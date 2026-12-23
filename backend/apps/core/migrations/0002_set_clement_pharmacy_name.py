from django.db import migrations


def set_default_pharmacy_name(apps, schema_editor):
    PharmacySettings = apps.get_model("core", "PharmacySettings")
    PharmacySettings.objects.filter(pharmacy_name="My Pharmacy").update(
        pharmacy_name="Clément AOSOT Pharmacy"
    )


class Migration(migrations.Migration):
    dependencies = [("core", "0001_initial")]

    operations = [
        migrations.RunPython(set_default_pharmacy_name, migrations.RunPython.noop),
    ]
