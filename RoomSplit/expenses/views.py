from decimal import Decimal
from django.db import transaction

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from rest_framework.authentication import TokenAuthentication
from rest_framework.permissions import IsAuthenticated

from .models import Room, Member, Expense, Repayment
from .serializers import (
    RoomSerializer,
    MemberSerializer,
    ExpenseSerializer,
    RepaymentSerializer
)


class ProtectedViewSet(viewsets.ModelViewSet):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]


class RoomViewSet(ProtectedViewSet):
    queryset = Room.objects.all()
    serializer_class = RoomSerializer

    def get_queryset(self):
        return Room.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    def perform_update(self, serializer):
        serializer.save(owner=self.request.user)

    @transaction.atomic
    def perform_destroy(self, instance):
        Repayment.objects.filter(room=instance).delete()
        Expense.objects.filter(room=instance).delete()
        Member.objects.filter(room=instance).delete()
        instance.delete()

    def calculate_balances(self, room):

        members = list(
            Member.objects.filter(room=room).order_by('id')
        )

        expenses = Expense.objects.filter(room=room)
        repayments = Repayment.objects.filter(room=room)

        if not members:
            raise ValidationError("No members in this group")

        contributions = {
            member.id: Decimal('0.00')
            for member in members
        }

        sent = contributions.copy()
        received = contributions.copy()

        total = Decimal('0.00')

        for expense in expenses:
            if expense.paid_by_id not in contributions:
                raise ValidationError("Invalid expense payer")

            total += expense.amount
            contributions[expense.paid_by_id] += expense.amount

        for repayment in repayments:
            if (
                repayment.from_member_id not in sent
                or repayment.to_member_id not in received
            ):
                raise ValidationError("Invalid repayment member")

            sent[repayment.from_member_id] += repayment.amount
            received[repayment.to_member_id] += repayment.amount

        share, remainder = divmod(
            int(total * 100), len(members)
        )

        balances = []

        for index, member in enumerate(members):

            paid = contributions[member.id]

            individual_share = Decimal(
                share + (1 if index < remainder else 0)
            ) / 100

            balance = (
                paid
                - individual_share
                + sent[member.id]
                - received[member.id]
            )

            balances.append({
                "member_id": member.id,
                "name": member.name,
                "paid": f"{paid:.2f}",
                "share": f"{individual_share:.2f}",
                "repaid": f"{sent[member.id]:.2f}",
                "received": f"{received[member.id]:.2f}",
                "balance": f"{balance:.2f}"
            })

        return total, balances

    def calculate_settlements(self, balances):

        creditors = []
        debtors = []

        for member in balances:

            balance = Decimal(member["balance"])

            if balance > 0:
                creditors.append({
                    "name": member["name"],
                    "id": member["member_id"],
                    "amount": balance
                })

            elif balance < 0:
                debtors.append({
                    "name": member["name"],
                    "id": member["member_id"],
                    "amount": abs(balance)
                })

        settlements = []
        i = 0
        j = 0

        while i < len(debtors) and j < len(creditors):

            amount = min(
                debtors[i]["amount"],
                creditors[j]["amount"]
            )

            settlements.append({
                "from": debtors[i]["name"],
                "from_id": debtors[i]["id"],
                "to": creditors[j]["name"],
                "to_id": creditors[j]["id"],
                "amount": f"{amount:.2f}"
            })

            debtors[i]["amount"] -= amount
            creditors[j]["amount"] -= amount

            if debtors[i]["amount"] == 0:
                i += 1

            if creditors[j]["amount"] == 0:
                j += 1

        return settlements

    @action(detail=True, methods=['get'])
    def summary(self, request, pk=None):

        room = self.get_object()
        total, balances = self.calculate_balances(room)

        return Response({
            "room": room.name,
            "total_expenses": f"{total:.2f}",
            "total_members": len(balances),
            "members": balances
        })

    @action(detail=True, methods=['get'])
    def settlements(self, request, pk=None):

        room = self.get_object()
        total, balances = self.calculate_balances(room)

        return Response({
            "room": room.name,
            "total_expenses": f"{total:.2f}",
            "settlements": self.calculate_settlements(balances)
        })

    @action(detail=True, methods=['get', 'post'])
    def repayments(self, request, pk=None):

        room = self.get_object()

        if request.method == 'GET':

            repayments = Repayment.objects.filter(
                room=room
            ).order_by('-paid_at')

            serializer = RepaymentSerializer(
                repayments, many=True
            )

            return Response(serializer.data)

        with transaction.atomic():

            room = self.get_queryset().select_for_update().get(
                pk=room.pk
            )

            serializer = RepaymentSerializer(data={
                "room": room.id,
                "from_member": request.data.get("from_member"),
                "to_member": request.data.get("to_member"),
                "amount": request.data.get("amount")
            })

            serializer.is_valid(raise_exception=True)

            sender = serializer.validated_data['from_member']
            receiver = serializer.validated_data['to_member']
            amount = serializer.validated_data['amount']

            total, balances = self.calculate_balances(room)

            balance_map = {
                member["member_id"]: Decimal(member["balance"])
                for member in balances
            }

            sender_balance = balance_map[sender.id]
            receiver_balance = balance_map[receiver.id]

            if sender_balance >= 0:
                raise ValidationError(
                    "This member does not owe money."
                )

            if receiver_balance <= 0:
                raise ValidationError(
                    "This member has no money to receive."
                )

            maximum = min(
                abs(sender_balance),
                receiver_balance
            )

            if amount > maximum:
                raise ValidationError(
                    f"Maximum repayment is {maximum:.2f}"
                )

            serializer.save()

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )


class MemberViewSet(ProtectedViewSet):
    queryset = Member.objects.all()
    serializer_class = MemberSerializer

    def get_queryset(self):
        return Member.objects.filter(
            room__owner=self.request.user
        )

    def perform_create(self, serializer):

        room = serializer.validated_data['room']

        if room.owner_id != self.request.user.id:
            raise ValidationError("Access denied")

        serializer.save()

    def perform_update(self, serializer):

        room = serializer.validated_data.get(
            'room', serializer.instance.room
        )

        if room.id != serializer.instance.room_id:
            raise ValidationError(
                "Members cannot change groups"
            )

        serializer.save()


class ExpenseViewSet(ProtectedViewSet):
    queryset = Expense.objects.all()
    serializer_class = ExpenseSerializer

    def get_queryset(self):
        return Expense.objects.filter(
            room__owner=self.request.user
        )

    def perform_create(self, serializer):

        room = serializer.validated_data['room']

        if room.owner_id != self.request.user.id:
            raise ValidationError("Access denied")

        serializer.save()

    def perform_update(self, serializer):

        room = serializer.validated_data.get(
            'room', serializer.instance.room
        )

        if room.owner_id != self.request.user.id:
            raise ValidationError("Access denied")

        serializer.save()
        