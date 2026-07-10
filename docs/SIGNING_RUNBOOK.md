# NexusOS Application Signing Runbook

## Key generation

Generate the Ed25519 signing identity on a protected offline administration workstation:

```powershell
openssl genpkey -algorithm ED25519 -out nexus-app-signing-private.pem
openssl pkey -in nexus-app-signing-private.pem -pubout -out nexus-app-signing-public.pem
```

Copy only `nexus-app-signing-public.pem` into the controlled NexusOS build. Keep the private key offline, encrypted, access-controlled, and backed up separately. Never commit it.

## Publisher thumbprint

On Windows, inspect the Authenticode certificate:

```powershell
Get-AuthenticodeSignature -LiteralPath .\StudioOS.exe | Format-List Status,SignerCertificate
```

The signature status must be `Valid`. Put the approved signer certificate thumbprint in `publisher_thumbprints`.

## Sign the manifest

Create the manifest beside the executable, then run from `nexus-launcher-electron`:

```powershell
npm run sign:app -- .\resources\apps\studioos\manifest.json D:\OfflineKey\nexus-app-signing-private.pem
```

The tool recalculates the executable SHA-256, rewrites the manifest deterministically, and creates `manifest.sig`.

## Key rotation

Key rotation is a release event. Replace the installer-protected public key only through an authenticated NexusOS release, re-sign every approved manifest, run the complete rejection/launch suite, and record the rotation in the release notes.
