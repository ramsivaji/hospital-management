import uuid

from django.contrib.auth.models import User
from django.db import models


class Member(models.Model):
    id = models.CharField(primary_key=True, max_length=120)
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    name = models.CharField(max_length=160)
    role = models.CharField(max_length=10)
    details = models.JSONField(default=dict)


class Appointment(models.Model):
    id = models.CharField(primary_key=True, default=uuid.uuid4, max_length=64)
    patient = models.ForeignKey(Member, on_delete=models.PROTECT, related_name="visits")
    doctor = models.ForeignKey(Member, on_delete=models.PROTECT, related_name="schedule")
    date = models.DateField()
    time = models.TimeField()
    reason = models.TextField()
    status = models.CharField(max_length=16, default="Upcoming")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(
            fields=["doctor", "date", "time"],
            condition=~models.Q(status="Cancelled"), name="one_active_doctor_slot",
        )]


class CareNote(models.Model):
    id = models.CharField(primary_key=True, default=uuid.uuid4, max_length=64)
    appointment = models.ForeignKey(Appointment, on_delete=models.CASCADE)
    kind = models.CharField(max_length=16)
    details = models.JSONField()
    booked_visit = models.OneToOneField(Appointment, null=True, on_delete=models.SET_NULL, related_name="recommendation")
