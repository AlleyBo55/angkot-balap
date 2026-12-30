"""Pack the OpenGL normal and ambient occlusion maps in Asphalt033_1K-JPG.zip."""
import sys
from pathlib import Path
from zipfile import ZipFile
from io import BytesIO
from PIL import Image
with ZipFile(sys.argv[1]) as package:
    def channel(name):
        return Image.open(BytesIO(package.read('Asphalt033_1K-JPG_'+name+'.jpg')))
    normal = channel('NormalGL').convert('RGB')
    occlusion = channel('AmbientOcclusion').convert('L')
    Image.merge('RGB', (*normal.split()[:2], occlusion)).resize((512,512), Image.Resampling.LANCZOS).save(
        Path(__file__).resolve().parents[1] / 'public/art/grit.webp', quality=72,method=6)
