#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
imports(){
 lib=$1;shift
 printf '.global %s\n' "$@" >"$d/decl"; (cat "$d/decl"; printf '%s:\nret\n' "$@") | as -o "$d/stub.o"
 objcopy -O pe-x86-64 "$d/stub.o" "$d/stub.obj"
 printf 'LIBRARY %s.dll\nEXPORTS\n' "$lib" >"$d/lib.def"
 printf '%s\n' "$@" >>"$d/lib.def"
 ld -mi386pep -shared "$d/stub.obj" "$d/lib.def" --out-implib "$d/$lib.a" -o "$d/$lib.dll"
}
imports kernel32 ExitProcess CreateDirectoryW DeleteFileW RemoveDirectoryW WriteFile CloseHandle MoveFileExW GetFileAttributesW CreateFileW lstrcpyW lstrcatW
imports user32 MessageBoxW
imports shell32 SHGetFolderPathW ShellExecuteW
imports ole32 CoInitialize CoUninitialize CoCreateInstance
printf '.section .rodata\n.global payload,payloadEnd\npayload:\n.incbin "../Flare.html"\npayloadEnd:\n'|as -o "$d/game.o"
gcc -Os -mabi=ms -mno-red-zone -maccumulate-outgoing-args -fshort-wchar -fno-pie -fno-stack-protector -ffreestanding -fno-asynchronous-unwind-tables -fno-ident -mcmodel=large -S setup.c -o "$d/setup.s"
# Preserve independent names across ELF to COFF conversion.
sed -i -E 's/\.LC([0-9]+)/str_\1/g; s/^(str_[0-9]+):/.global \1\n\1:/' "$d/setup.s"
as "$d/setup.s" -o "$d/setup.o"
readelf -rW "$d/setup.o" | awk '/R_X86_64/ && ($3!="R_X86_64_64" || $7!="0") {print;exit 1}' 
for name in game setup; do objcopy -O pe-x86-64 --rename-section .rodata=.rdata "$d/$name.o" "$d/$name.obj"; done
mkdir -p ../out
ld -mi386pep --subsystem windows --entry start --no-insert-timestamp "$d/setup.obj" "$d/game.obj" "$d"/*.a -o ../out/Flare-Setup-1.0.0.exe
