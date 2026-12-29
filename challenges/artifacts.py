"""Hand-built artifact generators (no third-party libraries): pcap and PNG."""
import socket
import struct
import zlib


def _checksum(data: bytes) -> int:
    if len(data) % 2:
        data += b"\x00"
    total = 0
    for i in range(0, len(data), 2):
        total += (data[i] << 8) + data[i + 1]
    while total >> 16:
        total = (total & 0xFFFF) + (total >> 16)
    return (~total) & 0xFFFF


def build_pcap(path: str, payload: bytes, sport: int = 44444, dport: int = 5353,
               src_ip: str = "10.0.0.5", dst_ip: str = "10.0.0.9") -> None:
    """Write a classic pcap with one Ethernet/IPv4/UDP packet carrying `payload`."""
    eth = bytes.fromhex("020000000001") + bytes.fromhex("020000000002") + b"\x08\x00"
    udp_len = 8 + len(payload)
    ip_len = 20 + udp_len
    ip_no_cksum = struct.pack(
        "!BBHHHBBH4s4s",
        0x45, 0, ip_len, 0x1234, 0, 64, 17, 0,
        socket.inet_aton(src_ip), socket.inet_aton(dst_ip),
    )
    ip = ip_no_cksum[:10] + struct.pack("!H", _checksum(ip_no_cksum)) + ip_no_cksum[12:]
    udp = struct.pack("!HHHH", sport, dport, udp_len, 0)
    packet = eth + ip + udp + payload

    global_header = struct.pack("<IHHiIII", 0xA1B2C3D4, 2, 4, 0, 0, 65535, 1)
    record = struct.pack("<IIII", 1735689600, 0, len(packet), len(packet)) + packet
    with open(path, "wb") as fh:
        fh.write(global_header + record)


def _png_chunk(ctype: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(ctype + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + ctype + data + struct.pack(">I", crc)


def build_png(path: str, comment: str) -> None:
    """Write a valid 1x1 PNG with a tEXt Comment chunk containing `comment`."""
    signature = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)
    raw_pixel = b"\x00\x20\x60\xa0"
    idat = zlib.compress(raw_pixel)
    text = b"Comment\x00" + comment.encode()
    data = (
        signature
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"tEXt", text)
        + _png_chunk(b"IDAT", idat)
        + _png_chunk(b"IEND", b"")
    )
    with open(path, "wb") as fh:
        fh.write(data)
