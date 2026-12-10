import json
from datetime import date

from django.contrib.auth import authenticate, login, logout
from django.db import IntegrityError, transaction
from django.db.models import Prefetch
from django.http import JsonResponse
from django.utils.timezone import localdate
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from .models import Appointment, CareNote, Member


def identity(visit):
    return dict(patientId=visit.patient_id, patientEmail=visit.patient.user.username,
                patientName=visit.patient.name, doctorId=visit.doctor_id, doctorName=visit.doctor.name)


def snapshot(request):
    if not request.user.is_authenticated:
        return JsonResponse({"session": None, "data": None})
    member = request.user.member
    visits = (Appointment.objects.filter(**{member.role: member})
              .select_related("patient__user", "doctor")
              .only("patient__name", "patient__user__username", "doctor__name", "doctor__details",
                    "date", "time", "reason", "status", "created_at")
              .prefetch_related(Prefetch("carenote_set", queryset=CareNote.objects.order_by("-pk"),
                                         to_attr="visit_notes"))
              .order_by("-created_at", "-pk"))
    data = dict(profile={**member.details, "name": member.name, "email": request.user.username},
                appointments=[], prescriptions=[], followups=[])
    for visit in visits:
        people = identity(visit)
        data["appointments"].append(dict(**people, id=visit.pk, date=visit.date,
            time=visit.time.strftime("%H:%M"), reason=visit.reason, status=visit.status,
            specialty=visit.doctor.details["specialty"], createdAt=visit.created_at))
        for note in visit.visit_notes:
            record = dict(**people, **note.details, id=note.pk, appointmentId=visit.pk)
            if note.kind == "followups":
                record.update(previousDate=visit.date, bookedAppointmentId=note.booked_visit_id,
                              status="Booked" if note.booked_visit_id else "Recommended")
            else:
                record["consultationDate"] = visit.date
            data[note.kind].append(record)
    return JsonResponse(dict(session=dict(id=member.pk, name=member.name, role=member.role,
                                          email=request.user.username), data=data))


@never_cache
@ensure_csrf_cookie
@require_GET
def session(request):
    return snapshot(request)


@never_cache
@require_GET
def availability(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Sign in to see available times."}, status=401)
    if request.user.member.role != "patient":
        return JsonResponse({"error": "A patient account is required."}, status=403)
    doctor_id = request.GET.get("doctor", "")
    try:
        day = date.fromisoformat(request.GET.get("date", ""))
    except ValueError:
        return JsonResponse({"error": "Select a valid appointment date."}, status=400)
    if not doctor_id or day < localdate():
        return JsonResponse({"error": "Select a doctor and a current or future date."}, status=400)
    times = (Appointment.objects.filter(doctor_id=doctor_id, date=day).exclude(status="Cancelled")
             .order_by("time").values_list("time", flat=True))
    return JsonResponse({"occupied": [time.strftime("%H:%M") for time in times]})


def payload(request):
    value = json.loads(request.body)
    if not isinstance(value, dict):
        raise ValueError("Expected a JSON object.")
    return value


@require_POST
def sign_in(request):
    try:
        body = payload(request)
        user = authenticate(request, username=field(body, "email").lower(), password=field(body, "password"))
        if user is None or getattr(user, "member", None) is None or user.member.role != body.get("role"):
            return JsonResponse({"error": "Check your email, password and portal."}, status=401)
    except (ValueError, TypeError):
        return JsonResponse({"error": "Enter your email and password."}, status=400)
    login(request, user)
    return snapshot(request)


@require_POST
def sign_out(request):
    logout(request)
    return snapshot(request)


def field(body, key, limit=2000, optional=False):
    value = body.get(key, "")
    if not isinstance(value, str) or len(value) > limit or (not optional and not value.strip()):
        raise ValueError(f"Check the {key} field.")
    return value.strip()


def book(patient, body):
    doctor = Member.objects.get(pk=field(body, "doctorId"), role="doctor")
    day = date.fromisoformat(field(body, "date"))
    time = field(body, "time")
    if (day < localdate() or day.isoweekday() % 7 not in doctor.details["weekdays"]
            or time not in doctor.details["slots"]):
        raise ValueError("Choose an available date and time.")
    note = None
    if body.get("followupId"):
        note = CareNote.objects.select_for_update().get(pk=field(body, "followupId"), kind="followups",
            appointment__patient=patient, appointment__doctor=doctor, booked_visit__isnull=True)
    visit = Appointment.objects.create(patient=patient, doctor=doctor, date=day, time=time, reason=field(body, "reason", 500))
    if note:
        note.booked_visit = visit
        note.save(update_fields=["booked_visit"])


def save_note(kind, visit, body):
    if visit.status != "Completed":
        raise ValueError("Choose a completed visit.")
    details = {"instructions": field(body, "instructions")}
    if kind == "prescriptions":
        meds = body.get("medicines")
        if not isinstance(meds, list) or not 1 <= len(meds) <= 50 or not all(isinstance(m, dict) for m in meds):
            raise ValueError("Enter medicine details.")
        details.update(diagnosis=field(body, "diagnosis"),
                       medicines=[{k: field(m, k) for k in ("name", "dosage", "frequency", "duration")} for m in meds],
                       followUpDate=date.fromisoformat(field(body, "followUpDate")).isoformat())
    else:
        details.update(summary=field(body, "summary"), nextDate=date.fromisoformat(field(body, "nextDate")).isoformat())
    CareNote.objects.create(appointment=visit, kind=kind, details=details)


@require_POST
def change(request, action):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Sign in to continue."}, status=401)
    member = request.user.member
    try:
        body = payload(request)
        with transaction.atomic():
            if action == "profile" and member.role == "patient":
                member.name = field(body, "name", 160)
                member.details = {k: field(body, k, optional=True) for k in ("phone", "address", "dateOfBirth", "bloodGroup")}
                member.save()
            elif action == "book" and member.role == "patient":
                book(member, body)
            elif action == "status" or (member.role == "doctor" and action in ("prescriptions", "followups")):
                visit = Appointment.objects.select_for_update().get(pk=field(body, "appointmentId"), **{member.role: member})
                if action == "status":
                    status = field(body, "status")
                    allowed = ["Cancelled", "Completed"] if member.role == "doctor" else ["Cancelled"]
                    if visit.status != "Upcoming" or status not in allowed:
                        raise ValueError("This visit cannot be updated to that status.")
                    visit.status = status
                    visit.save(update_fields=["status"])
                    if status == "Cancelled":
                        CareNote.objects.filter(booked_visit=visit).update(booked_visit=None)
                else:
                    save_note(action, visit, body)
            else:
                return JsonResponse({"error": "This action is unavailable."}, status=403)
    except (Member.DoesNotExist, Appointment.DoesNotExist, CareNote.DoesNotExist):
        return JsonResponse({"error": "The selected record is unavailable."}, status=404)
    except IntegrityError:
        return JsonResponse({"error": "That slot was booked. Select another time."}, status=409)
    except (TypeError, ValueError) as exc:
        return JsonResponse({"error": str(exc)}, status=400)
    return snapshot(request)
