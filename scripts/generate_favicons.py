import os
import zlib
import struct

# SVG Content for transparent glass ABL logo favicon
SVG_CONTENT = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
  <defs>
    <!-- Ultra transparent glass backdrop -->
    <linearGradient id="glassBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e293b" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#0f172a" stop-opacity="0.15"/>
    </linearGradient>
    
    <linearGradient id="glassBorder" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0.08"/>
    </linearGradient>

    <!-- Letter A Gradient: Amber Gold -->
    <linearGradient id="gradA" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FDE047" />
      <stop offset="100%" stop-color="#D97706" />
    </linearGradient>
    
    <!-- Letter B Gradient: Electric Blue -->
    <linearGradient id="gradB" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#60A5FA" />
      <stop offset="100%" stop-color="#1D4ED8" />
    </linearGradient>

    <!-- Letter L Gradient: Metallic Silver White -->
    <linearGradient id="gradL" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="100%" stop-color="#94A3B8" />
    </linearGradient>

    <!-- High contrast shadow filter for crisp visibility on light & dark browser tabs -->
    <filter id="dropShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000000" flood-opacity="0.6"/>
    </filter>
  </defs>

  <!-- Glass Card Frame with Rounded Corners & Subtle Border -->
  <rect x="20" y="80" width="472" height="352" rx="72" fill="url(#glassBg)" stroke="url(#glassBorder)" stroke-width="6" filter="url(#dropShadow)" />

  <!-- Clean, bold, unclipped text ABL -->
  <g font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="205" text-anchor="middle" filter="url(#dropShadow)">
    <text x="124" y="326" fill="url(#gradA)">A</text>
    <text x="256" y="326" fill="url(#gradB)">B</text>
    <text x="388" y="326" fill="url(#gradL)">L</text>
  </g>
</svg>
"""

def make_png_rgba(width, height, draw_func):
    """Generate raw RGBA PNG buffer using zlib & struct."""
    raw_data = bytearray()
    for y in range(height):
        raw_data.append(0) # Filter byte 0 (None)
        for x in range(width):
            r, g, b, a = draw_func(x, y, width, height)
            raw_data.extend([r, g, b, a])

    def chunk(chunk_type, data):
        c_type = chunk_type.encode('ascii')
        crc = zlib.crc32(c_type + data) & 0xffffffff
        return struct.pack('>I', len(data)) + c_type + data + struct.pack('>I', crc)

    header = b'\x89PNG\r\n\x1a\n'
    ihdr = chunk('IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0))
    compressed = zlib.compress(raw_data, 9)
    idat = chunk('IDAT', compressed)
    iend = chunk('IEND', b'')
    return header + ihdr + idat + iend

def draw_abl_icon(x, y, w, h):
    """Renders transparent glass card with ABL text color regions."""
    nx, ny = x / w, y / h
    
    # Outer padding check
    cx, cy = 0.5, 0.5
    rx, ry = 0.44, 0.35
    dx = (nx - cx) / rx
    dy = (ny - cy) / ry
    
    # Glass box border (rounded rect)
    in_box = (dx*dx + dy*dy) <= 1.0
    is_border = 0.90 <= (dx*dx + dy*dy) <= 1.0
    
    # Text region bounds (approx centered)
    in_text_y = 0.32 <= ny <= 0.68
    
    # A region (left 1/3)
    in_a = in_text_y and (0.16 <= nx <= 0.37)
    # B region (mid 1/3)
    in_b = in_text_y and (0.39 <= nx <= 0.61)
    # L region (right 1/3)
    in_l = in_text_y and (0.63 <= nx <= 0.84)
    
    if in_a:
        # Amber Gold (#F59E0B)
        return (245, 158, 11, 255)
    elif in_b:
        # Electric Blue (#2563EB)
        return (37, 99, 235, 255)
    elif in_l:
        # Silver White (#F8FAFC)
        return (248, 250, 252, 255)
    elif is_border:
        # Glass border highlight
        return (255, 255, 255, 90)
    elif in_box:
        # Glass backdrop transparent fill
        return (15, 23, 42, 60)
    else:
        # 100% Transparent background
        return (0, 0, 0, 0)

def main():
    public_dir = os.path.abspath('public')
    os.makedirs(public_dir, exist_ok=True)
    
    # Save SVG
    svg_path = os.path.join(public_dir, 'favicon.svg')
    with open(svg_path, 'w', encoding='utf-8') as f:
        f.write(SVG_CONTENT)
    print(f"Saved {svg_path}")

    # Generate PNG sizes
    sizes = {
        'favicon-32x32.png': (32, 32),
        'icon-192.png': (192, 192),
        'icon-512.png': (512, 512),
        'apple-touch-icon.png': (180, 180),
    }

    for filename, (w, h) in sizes.items():
        out_path = os.path.join(public_dir, filename)
        png_data = make_png_rgba(w, h, draw_abl_icon)
        with open(out_path, 'wb') as f:
            f.write(png_data)
        print(f"Generated {out_path} ({w}x{h})")

if __name__ == '__main__':
    main()
