from django.contrib import admin
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from expenses.views import (
    RoomViewSet,
    MemberViewSet,
    ExpenseViewSet
)

from expenses.auth_views import register, login, logout


router = DefaultRouter()

router.register('rooms', RoomViewSet)
router.register('members', MemberViewSet)
router.register('expenses', ExpenseViewSet)


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include(router.urls)),

    path('api/register/', register),
    path('api/login/', login),
    path('api/logout/', logout),
]