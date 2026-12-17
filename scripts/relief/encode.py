"""地形晕渲第三步：把 project.mjs 算出的灰度字节存成 public/data/relief.jpg。用法：python scripts/relief/encode.py <crop 目录>"""
import json, os, sys
from PIL import Image

d = sys.argv[1]
size = json.load(open(f'{d}/relief.json'))
im = Image.frombytes('L', (size['width'], size['height']), open(f'{d}/relief.raw', 'rb').read())
im.save('public/data/relief.jpg', quality=72, optimize=True, progressive=True)
print('relief.jpg', os.path.getsize('public/data/relief.jpg') // 1024, 'KB')
