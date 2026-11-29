#!/bin/bash
# Makes the signing certificate used for every Mac release. Run it once, ever.
#
# It is self-signed: macOS still warns about browser downloads, but because every version is
# signed with the same certificate, the Accessibility permission survives updates.
# Keep the folder private and backed up, and never commit it.
set -euo pipefail

out="${1:-$HOME/mech-click-signing}"
[ -e "$out/certificate.p12.base64" ] && { echo "A certificate already exists in $out. Keep using it."; exit 1; }
mkdir -p "$out"
chmod 700 "$out"
cd "$out"

openssl rand -hex 24 | tr -d '\n' > password.txt
MSYS2_ARG_CONV_EXCL="/CN=" openssl req -x509 -newkey rsa:2048 -nodes -days 7300 \
  -keyout key.pem -out cert.pem -subj "/CN=Mech Click Self-Signed" \
  -addext "basicConstraints=critical,CA:false" \
  -addext "keyUsage=critical,digitalSignature" \
  -addext "extendedKeyUsage=critical,codeSigning" 2>/dev/null

# macOS cannot read the newest .p12 encryption that OpenSSL 3 uses by default.
legacy=""
openssl pkcs12 -help 2>&1 | grep -q -- '-legacy' && legacy="-legacy"
openssl pkcs12 -export $legacy -inkey key.pem -in cert.pem -name "Mech Click Self-Signed" \
  -out certificate.p12 -passout file:password.txt
openssl base64 -A -in certificate.p12 -out certificate.p12.base64
rm key.pem cert.pem
chmod 600 ./*

cat <<EOF

Done. Add two secrets on GitHub:
  https://github.com/siddreddy07/mech-click/settings/secrets/actions

  MAC_CERT_P12        the whole contents of $out/certificate.p12.base64
  MAC_CERT_PASSWORD   the whole contents of $out/password.txt

Back up that folder. A different certificate would ask every Mac user for permission again.
EOF
