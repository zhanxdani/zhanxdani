"""Writes a minimal one-page placeholder public/cv.pdf. Replace it with the real CV."""
import os
lines = ["Zhantai Dan  -  Full-stack / AI Product Engineer",
         "Placeholder CV. TODO: replace public/cv.pdf with the real PDF.",
         "Until then, the plain CV lives at /cv on the site."]
content = "BT /F1 16 Tf 60 740 Td 22 TL " + " ".join(f"({l}) Tj T*" for l in lines) + " ET"
objs = ["<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        f"<< /Length {len(content)} >>\nstream\n{content}\nendstream"]
out = b"%PDF-1.4\n"; offsets = []
for i, o in enumerate(objs, 1):
    offsets.append(len(out)); out += f"{i} 0 obj\n{o}\nendobj\n".encode()
xref = len(out)
out += f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode()
for off in offsets: out += f"{off:010d} 00000 n \n".encode()
out += f"trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
path = os.path.join(os.path.dirname(__file__), "..", "public", "cv.pdf")
open(path, "wb").write(out); print("wrote", path, len(out), "bytes")
