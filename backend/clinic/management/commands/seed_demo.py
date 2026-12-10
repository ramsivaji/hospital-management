import json
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.timezone import localdate

from clinic.models import Appointment, CareNote, Member


class Command(BaseCommand):
    help = "Create fictional demo accounts and visits."

    @transaction.atomic
    def handle(self, *args, **options):
        fixture = json.loads((settings.ROOT / "backend/demo.json").read_text())
        doctors = json.loads((settings.ROOT / "src/doctors.json").read_text())

        def member(key, email, name, role, details, password=None):
            user, created = User.objects.get_or_create(username=email, defaults={"email": email})
            if created:
                user.set_password(password)
                user.save()
            Member.objects.get_or_create(id=key, defaults=dict(user=user, name=name, role=role, details=details))

        for doctor in doctors:
            member(doctor["id"], doctor["loginEmail"], doctor["name"], "doctor", doctor, "doctor123")
        for visit in fixture["appointments"]:
            main = visit["patientId"] == "patient-demo"
            member(visit["patientId"], visit["patientEmail"], visit["patientName"], "patient",
                   fixture["profile"] if main else {}, "patient123" if main else None)
            Appointment.objects.get_or_create(id=visit["id"], defaults=dict(
                doctor_id=visit["doctorId"], patient_id=visit["patientId"], time=visit["time"],
                date=localdate() + timedelta(days=visit["offset"]), reason=visit["reason"], status=visit["status"]))
        for kind, fields in [("prescriptions", ["diagnosis", "medicines", "instructions", "followUpDate"]),
                             ("followups", ["summary", "instructions", "nextDate"])]:
            for note in fixture[kind]:
                details = {key: note[key] for key in fields}
                details[fields[-1]] = (localdate() + timedelta(days=note[fields[-1]])).isoformat()
                CareNote.objects.get_or_create(id=note["id"], defaults=dict(
                    appointment_id=note["appointmentId"], kind=kind, details=details))
        self.stdout.write("Demo accounts and records are ready.")
