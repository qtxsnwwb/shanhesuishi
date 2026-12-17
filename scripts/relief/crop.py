"""地形晕渲第一步：从 Natural Earth 的 SR_50M.tif（全球 1/30 度一格的山体阴影图）裁出中国及周边，存成原始灰度字节。

用法：python scripts/relief/crop.py <SR_50M.tif 路径> <输出目录>
输出 crop.raw（每格一个字节）和 crop.json（左上角经纬度、格距、宽高）。第二步见 project.mjs。
"""
import json, sys
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
src, out = sys.argv[1], sys.argv[2]
STEP = 1 / 30                      # SR_50M：每格 2 分
LON0, LAT0 = -180.0, 90.0          # 全图左上角（格子边缘）
WEST, EAST, NORTH, SOUTH = 50.0, 155.0, 62.0, -2.0

im = Image.open(src).convert('L')
left, top = round((WEST - LON0) / STEP), round((LAT0 - NORTH) / STEP)
right, bottom = round((EAST - LON0) / STEP), round((LAT0 - SOUTH) / STEP)
crop = im.crop((left, top, right, bottom))
open(f'{out}/crop.raw', 'wb').write(crop.tobytes())
json.dump({'west': LON0 + left * STEP, 'north': LAT0 - top * STEP, 'step': STEP, 'width': crop.width, 'height': crop.height}, open(f'{out}/crop.json', 'w'))
print('裁出', crop.size)
