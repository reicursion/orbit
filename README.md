# Orbit

A personal life app: check-ins, study, calendar, money, health and a look back at how things went.

- `web/`: the web app (plain JavaScript and Preact, no build step). `web/setup.sh` puts it online with Firebase, on the free plan. After that, every change to `web/` on `main` updates it by itself (`.github/workflows/update-orbit.yml`), but never the database or its rules.
- `ios/`: the iPhone and iPad app. It shows the web app and adds reminders, Apple Health and Shortcuts. `ios/install.sh` builds and installs it from a Mac with Xcode.
- `edge/`: the Edge add-on that opens Orbit in every new tab.
- `tests/`: the checks, run against the Firebase emulators. The paths in `run.sh` and `all.sh` are for the machine they were written on.

What you log in Orbit is saved in your own Firebase project and is not in this repository.
