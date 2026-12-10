from django.urls import path

from . import views

urlpatterns = [
    path("api/session/", views.session),
    path("api/availability/", views.availability),
    path("api/login/", views.sign_in),
    path("api/logout/", views.sign_out),
    path("api/<str:action>/", views.change),
]
