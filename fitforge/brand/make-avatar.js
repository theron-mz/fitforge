// 生成无水印的硬朗健身小程序头像（纯 Node，无第三方依赖）
// 输出 1024x1024 PNG：近黑底 + 荧光黄绿哑铃
const fs = require('fs')
const zlib = require('zlib')
const path = require('path')

const W = 1024
const H = 1024
const BG = [0x0b, 0x0c, 0x0e]       // #0B0C0E 近黑
const ACID = [0xd6, 0xff, 0x3f]     // #D6FF3F 荧光黄绿

// RGBA 像素缓冲
const raw = Buffer.alloc(H * (1 + W * 4))

function setPixel(x, y, rgb) {
    if (x < 0 || x >= W || y < 0 || y >= H) return
    const row = y * (1 + W * 4)
    const off = row + 1 + x * 4
    raw[off] = rgb[0]
    raw[off + 1] = rgb[1]
    raw[off + 2] = rgb[2]
    raw[off + 3] = 0xff
}

// 填充背景
for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) setPixel(x, y, BG)
}

// 八边形：外接正方形半边长 r，四角按 c 截断
function octagon(cx, cy, r, c, rgb) {
    for (let y = cy - r; y <= cy + r; y++) {
        for (let x = cx - r; x <= cx + r; x++) {
            const dx = Math.abs(x - cx)
            const dy = Math.abs(y - cy)
            if (dx <= r && dy <= r && (dx + dy) <= r + c) setPixel(x, y, rgb)
        }
    }
}

// 矩形横杆
function rect(x0, y0, x1, y1, rgb) {
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) setPixel(x, y, rgb)
    }
}

// 哑铃构图：两端八边形配重片 + 中间握杆 + 卡箍
const cy = 512
octagon(300, cy, 205, 92, ACID)   // 左配重
octagon(724, cy, 205, 92, ACID)   // 右配重
rect(300, 462, 724, 562, ACID)    // 握杆
rect(448, 470, 576, 554, ACID)    // 握杆中段加厚

// --- PNG 编码 ---
function crc32(buf) {
    let c = ~0
    for (let i = 0; i < buf.length; i++) {
        c ^= buf[i]
        for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
    }
    return (~c) >>> 0
}
function chunk(type, data) {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length, 0)
    const t = Buffer.from(type, 'ascii')
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0)
    return Buffer.concat([len, t, data, crc])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(W, 0)
ihdr.writeUInt32BE(H, 4)
ihdr[8] = 8   // bit depth
ihdr[9] = 6   // color type RGBA
ihdr[10] = 0  // compression
ihdr[11] = 0  // filter
ihdr[12] = 0  // interlace

const idat = zlib.deflateSync(raw, { level: 9 })
const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
])

const out = path.join(__dirname, 'fitforge-avatar.png')
fs.writeFileSync(out, png)
console.log('saved ' + out + ' (' + png.length + ' bytes)')
