"""Compare a 1.0 release to files built from source, without any private key.
Use apksigner verify separately to verify Android signatures.
"""
import argparse
import hashlib
import pathlib
import zipfile
from sys import exit

root = pathlib.Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('apk', type=pathlib.Path, help='Delivered fan game v1.0 signed APK')
parser.add_argument('html', type=pathlib.Path, help='Standalone HTML from the same release')
parser.add_argument('--rebuilt', type=pathlib.Path, default=root/'out'/'Flare-aligned-unsigned.apk')
args = parser.parse_args()
apk_digest = 'cef2452c20d1ab9d8cc0d47f076fbfcc983bb959f6d108eeebf7831c9473f5c0'
html_digest = '46545267e63749268e6adb070022fac8acfc943a1bd03fccc9bcf590f8b7fb7c'

def verify(ok, name):
    if not ok:
        exit('Different or invalid file: ' + name)
    print('PASS', name)

verify(hashlib.sha256(args.apk.read_bytes()).hexdigest() == apk_digest, 'signed APK checksum')
html = args.html.read_bytes()
verify(hashlib.sha256(html).hexdigest() == html_digest, 'standalone HTML checksum')
verify(html == (root / 'Flare.html').read_bytes(), 'rebuilt HTML')
with zipfile.ZipFile(args.apk) as signed, zipfile.ZipFile(args.rebuilt) as unsigned:
    verify(signed.testzip() is None and unsigned.testzip() is None, 'APK entry CRCs')
    metadata = ['META-INF/MANIFEST.MF', 'META-INF/RELEASE.RSA', 'META-INF/RELEASE.SF']
    verify(sorted(signed.namelist()) == sorted(unsigned.namelist()+metadata), 'APK entry list and signature metadata')
    verify(signed.read('assets/index.html') == html, 'embedded game')
    verify(signed.read('classes.dex').startswith(b'dex\n'), 'DEX magic')
    for path in unsigned.namelist():
        verify(unsigned.read(path) == signed.read(path), path)
