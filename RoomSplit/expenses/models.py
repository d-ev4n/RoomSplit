from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator
from decimal import Decimal


class Room(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True
    )

    name = models.CharField(max_length=100)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Member(models.Model):
    room = models.ForeignKey(
        Room,
        on_delete=models.CASCADE
    )

    name = models.CharField(max_length=100)

    def __str__(self):
        return self.name


class Expense(models.Model):
    room = models.ForeignKey(
        Room,
        on_delete=models.CASCADE
    )

    paid_by = models.ForeignKey(
        Member,
        on_delete=models.PROTECT
    )

    description = models.CharField(max_length=200)

    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))]
    )

    category = models.CharField(max_length=50)

    date = models.DateField(auto_now_add=True)

    def __str__(self):
        return self.description


class Repayment(models.Model):
    room = models.ForeignKey(
        Room,
        on_delete=models.CASCADE
    )

    from_member = models.ForeignKey(
        Member,
        on_delete=models.PROTECT,
        related_name='repayments_sent'
    )

    to_member = models.ForeignKey(
        Member,
        on_delete=models.PROTECT,
        related_name='repayments_received'
    )

    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))]
    )

    paid_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.from_member} to {self.to_member}"