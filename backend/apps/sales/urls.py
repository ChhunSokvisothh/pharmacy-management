from django.urls import path

from .views import CheckoutView

urlpatterns = [path("sales/checkout/", CheckoutView.as_view(), name="sales-checkout")]
