# Contributing to OpenVenue

Thank you for helping improve **OpenVenue**!

## Development Workflow

1. Fork the repository and create a feature branch from `main` (or `feature/openvenue-firebase-platform`).
2. Install dependencies:
   ```bash
   npm install
   cp .env.example .env
   ```
3. Make focused, well-typed changes following the existing modular architecture in `src/services/`, `src/pages/`, and `src/components/`.
4. Verify your changes before opening a pull request:
   ```bash
   npm run typecheck
   npm run lint
   npm run test
   npm run build
   ```
5. If you modify `firebase/firestore.rules`, also run `npm run test:rules` against the Firebase Emulator Suite.

## Security Guidelines

- Never commit `.env`, `serviceAccountKey.json`, personal emails, or credentials.
- Never add `allow read, write: if true;` in `firebase/firestore.rules` or `firebase/storage.rules`.
- Keep all role checks enforced server-side in Firestore Security Rules.

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
