import json
import os
import re
import sys


def main():
    root_dir = os.path.dirname(os.path.abspath(__file__))
    version_file = os.path.join(root_dir, "VERSION")

    if not os.path.exists(version_file):
        print("File VERSION non trovato!")
        sys.exit(1)

    with open(version_file, "r", encoding="utf-8") as f:
        new_version = f.read().strip()

    if not new_version:
        print("Il file VERSION è vuoto!")
        sys.exit(1)

    print(f"Aggiorno Autify-Evo alla versione: {new_version}")

    # 0. backend/app/version.py
    with open(
        os.path.join(root_dir, "backend", "app", "version.py"), "w", encoding="utf-8"
    ) as f:
        f.write(
            f'# Generated from root VERSION by bump_version.py.\nAPP_VERSION = "{new_version}"\n'
        )

    # 1. backend/app/main.py
    backend_main = os.path.join(root_dir, "backend", "app", "main.py")
    if os.path.exists(backend_main):
        with open(backend_main, "r", encoding="utf-8") as f:
            content = f.read()
        content = re.sub(r'version="[\d\.]+"', f'version="{new_version}"', content)
        with open(backend_main, "w", encoding="utf-8") as f:
            f.write(content)
        print("OK: backend/app/main.py aggiornato.")

    # 2. frontend/package.json
    pkg_path = os.path.join(root_dir, "frontend", "package.json")
    if os.path.exists(pkg_path):
        with open(pkg_path, "r", encoding="utf-8") as f:
            pkg = json.load(f)
        pkg["version"] = new_version
        with open(pkg_path, "w", encoding="utf-8") as f:
            json.dump(pkg, f, indent=2, ensure_ascii=False)
            f.write("\n")
        print("OK: frontend/package.json aggiornato.")

    # 3. frontend/src/lib/version.ts
    ts_ver_path = os.path.join(root_dir, "frontend", "src", "lib", "version.ts")
    os.makedirs(os.path.dirname(ts_ver_path), exist_ok=True)
    with open(ts_ver_path, "w", encoding="utf-8") as f:
        f.write(
            f'// Generato/sincronizzato da bump_version.py a partire da VERSION\nexport const APP_VERSION = "{new_version}";\n'
        )
    print("OK: frontend/src/lib/version.ts aggiornato.")

    # 4. ARCHITECTURE_MAP.md
    arch_map = os.path.join(root_dir, "ARCHITECTURE_MAP.md")
    if os.path.exists(arch_map):
        with open(arch_map, "r", encoding="utf-8") as f:
            content = f.read()
        content = re.sub(
            r"(Single Source of Truth \(SSOT\) del Progetto — v)[\d\.]+",
            f"\\g<1>{new_version}",
            content,
        )
        with open(arch_map, "w", encoding="utf-8") as f:
            f.write(content)
        print("OK: ARCHITECTURE_MAP.md aggiornato.")

    # 5. docker-compose.yml
    docker_compose = os.path.join(root_dir, "docker-compose.yml")
    if os.path.exists(docker_compose):
        with open(docker_compose, "r", encoding="utf-8") as f:
            content = f.read()
        content = re.sub(r"CACHE_BUST=[\d\.]+", f"CACHE_BUST={new_version}", content)
        with open(docker_compose, "w", encoding="utf-8") as f:
            f.write(content)
        print("OK: docker-compose.yml aggiornato.")

    print("\nFatto!")


if __name__ == "__main__":
    main()
