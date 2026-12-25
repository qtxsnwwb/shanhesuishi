#!/bin/bash
# 一条命令把一处的柔光从头算到尾：导出场景 → 分段算光 → 算零件缝隙 → 打包。开发服务器要先开着。
#   bash scripts/walk/light/run.sh 名字 城 第几步 "x0,z0,x1,z1" [采样数]
#   虹桥（只算桥、河岸和桥头铺子，边上 9 米渐变）：WORK=D:/tmp/hq WRAP="bash …/slot.sh" bash scripts/walk/light/run.sh hongqiao 虹桥 0 "-46,-32,36,32"
# 环境变量：BLENDER（程序在哪）、WORK（中间文件放哪，必填）、BASE（网页地址）、WRAP（排队脚本，如 "bash …/slot.sh"）、KITS（零件库，空格隔开）
# 每一段单独一个 Blender，中间结果都留着：断了再跑一次，已经算好的段会跳过；材质、桥色、树改过，先删 WORK 再跑。
set -e; name=$1; city=$2; step=$3; box=$4; spp=${5:-8}; here="$(cd "$(dirname "$0")" && pwd)"; root="$(cd "$here/../../.." && pwd)"
BLENDER=${BLENDER:-"D:/Program Files/Blender Foundation/Blender 5.3/blender.exe"}; WORK=${WORK:?要写明中间文件放哪}; WRAP=${WRAP:-}; mkdir -p "$WORK" "$root/public/walk/light"
KITS=${KITS:-"build/hongqiao props/goods props/street props/carts props/boats props/animals props/suburb props/song props/furniture-high"}
bl() { $WRAP "$BLENDER" -b --factory-startup -t 3 -P "$@"; }
[ -f "$WORK/scene.json" ] || $WRAP node "$here/export_scene.mjs" "$city" "$step" "$box" "$WORK/scene.json"
for part in solid,sky sun floor; do out="$WORK/${part%%,*}.npz"; [ -f "$out" ] || bl "$here/bake_scene.py" -- "$WORK/scene.json" "$out" "--box=$box" --spp "$spp" --only "$part"; done
[ -f "$WORK/parts.npz" ] || bl "$here/bake_parts.py" -- "$WORK/parts.npz" $KITS
python "$here/pack_light.py" "$WORK/solid.npz,$WORK/sun.npz,$WORK/floor.npz" "$WORK/parts.npz" "$root/public/walk/light/$name.bin"
