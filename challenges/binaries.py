"""Reverse-engineering challenge binaries: transforms, inverses, C sources, build."""
import os
import subprocess
import tempfile


# ---------------------------------------------------------------- Crackme (D9)
def crackme_encrypt(data: bytes) -> list[int]:
    return [((b ^ 0x5A) + (i * 7)) & 0xFF for i, b in enumerate(data)]


def crackme_decrypt(enc: list[int]) -> bytes:
    return bytes(((e - (i * 7)) & 0xFF) ^ 0x5A for i, e in enumerate(enc))


CRACKME_TEMPLATE = r"""
#include <stdio.h>
#include <string.h>

static const unsigned char target[] = { __TARGET__ };
static const int tlen = __LEN__;

int main(int argc, char **argv) {
    if (argc != 2) {
        printf("usage: %s <password>\n", argv[0]);
        return 1;
    }
    int n = (int)strlen(argv[1]);
    if (n != tlen) {
        printf("Wrong length.\n");
        return 1;
    }
    for (int i = 0; i < n; i++) {
        unsigned char c = (unsigned char)(((unsigned char)argv[1][i] ^ 0x5A) + i * 7);
        if (c != target[i]) {
            printf("Access denied.\n");
            return 1;
        }
    }
    printf("Access granted.\n");
    return 0;
}
"""


# ---------------------------------------------------------------- Vault (DK)
def vault_encrypt(data: bytes) -> list[int]:
    out = []
    for i, b in enumerate(data):
        x = ((b << 3) | (b >> 5)) & 0xFF
        x ^= (0x37 + i * 13) & 0xFF
        x = (x + i * 5 + 11) & 0xFF
        out.append(x)
    return out


def vault_decrypt(enc: list[int]) -> bytes:
    out = []
    for i, x in enumerate(enc):
        x = (x - i * 5 - 11) & 0xFF
        x ^= (0x37 + i * 13) & 0xFF
        x = ((x >> 3) | (x << 5)) & 0xFF
        out.append(x)
    return bytes(out)


VAULT_TEMPLATE = r"""
#include <stdio.h>
#include <string.h>
#include <stdlib.h>

static const unsigned char target[] = { __TARGET__ };
static const int tlen = __LEN__;

static int debugger_attached(void) {
    FILE *f = fopen("/proc/self/status", "r");
    if (!f) return 0;
    char line[256];
    while (fgets(line, sizeof line, f)) {
        if (strncmp(line, "TracerPid:", 10) == 0) {
            int pid = atoi(line + 10);
            fclose(f);
            return pid != 0;
        }
    }
    fclose(f);
    return 0;
}

static unsigned char rotl3(unsigned char x) {
    return (unsigned char)((x << 3) | (x >> 5));
}

int main(int argc, char **argv) {
    if (argc != 2) {
        printf("usage: %s <passphrase>\n", argv[0]);
        return 1;
    }
    if (debugger_attached()) {
        printf("Nice try.\n");
        return 2;
    }
    int n = (int)strlen(argv[1]);
    if (n != tlen) {
        printf("The vault stays shut.\n");
        return 1;
    }
    for (int i = 0; i < n; i++) {
        unsigned char x = rotl3((unsigned char)argv[1][i]);
        x ^= (unsigned char)(0x37 + i * 13);
        x = (unsigned char)(x + i * 5 + 11);
        if (x != target[i]) {
            printf("The vault stays shut.\n");
            return 1;
        }
    }
    printf("The vault opens.\n");
    return 0;
}
"""


def _c_array(values: list[int]) -> str:
    return ", ".join(str(v) for v in values)


def compile_binary(source: str, out_path: str) -> None:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with tempfile.NamedTemporaryFile("w", suffix=".c", delete=False) as fh:
        fh.write(source)
        src_path = fh.name
    try:
        subprocess.run(
            ["gcc", "-O2", "-s", "-o", out_path, src_path],
            check=True,
        )
    finally:
        os.unlink(src_path)


def build_crackme(flag: str, out_path: str) -> None:
    target = crackme_encrypt(flag.encode())
    source = (
        CRACKME_TEMPLATE
        .replace("__TARGET__", _c_array(target))
        .replace("__LEN__", str(len(target)))
    )
    compile_binary(source, out_path)


def build_vault(flag: str, out_path: str) -> None:
    target = vault_encrypt(flag.encode())
    source = (
        VAULT_TEMPLATE
        .replace("__TARGET__", _c_array(target))
        .replace("__LEN__", str(len(target)))
    )
    compile_binary(source, out_path)
