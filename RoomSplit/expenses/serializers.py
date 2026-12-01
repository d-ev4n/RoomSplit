from rest_framework import serializers
from .models import Room, Member, Expense, Repayment


class RoomSerializer(serializers.ModelSerializer):
    class Meta:
        model = Room
        fields = '__all__'
        read_only_fields = ['owner']


class MemberSerializer(serializers.ModelSerializer):
    class Meta:
        model = Member
        fields = '__all__'


class ExpenseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Expense
        fields = '__all__'

    def validate(self, data):
        room = data.get(
            'room', getattr(self.instance, 'room', None)
        )

        paid_by = data.get(
            'paid_by', getattr(self.instance, 'paid_by', None)
        )

        if paid_by and room and paid_by.room_id != room.id:
            raise serializers.ValidationError(
                "The member must belong to this group."
            )

        return data


class RepaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Repayment
        fields = '__all__'

    def validate(self, data):
        room = data['room']
        sender = data['from_member']
        receiver = data['to_member']

        if sender.id == receiver.id:
            raise serializers.ValidationError(
                "A member cannot pay themselves."
            )

        if sender.room_id != room.id or receiver.room_id != room.id:
            raise serializers.ValidationError(
                "Both members must belong to the same group."
            )

        return data