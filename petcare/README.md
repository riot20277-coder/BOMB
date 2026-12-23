# PetCare

Ընտանի կենդանիների խնամքի կազմակերպման հավելված՝ գրված Dart լեզվով (Flutter 3.50)։

## Գործարկում

```
flutter pub get
flutter run
```

Թեստեր՝ `flutter test`։ APK՝ `flutter build apk --release`։

## Կոդի կառուցվածքը

| Ֆայլ | Ինչ է անում |
|---|---|
| `lib/main.dart` | Մեկնարկ, գույներ, տառատեսակներ |
| `lib/models.dart` | Տվյալների դասերը՝ `Pet`, `Feeding`, `Care`, `VetEvent`, `LogEntry` |
| `lib/store.dart` | Տվյալների պահպանում, օրվա գործերի հաշվարկ, պատմություն |
| `lib/notifications.dart` | Այցերի և պատվաստումների հիշեցումներ |
| `lib/dates.dart` | Ամսաթվերի հաշվարկ և հայերեն ձևաչափ |
| `lib/screens/` | Էկրաններ՝ գլխավոր, կենդանու էջ, ձևեր |
| `lib/widgets.dart` | Ընդհանուր տարրեր |

Տվյալները պահվում են միայն հեռախոսում (`shared_preferences`)։
