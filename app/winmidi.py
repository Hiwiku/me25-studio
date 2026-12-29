"""Windows multimedia MIDI via RtMidi. Reuse the desktop patch protocol."""
import time
import rtmidi
from .device import ME25Device, DeviceError
from .protocol import IDENTITY_REQUEST


class WindowsDevice(ME25Device):
    rx = tx = None

    def _close_locked(self):
        for port in (self.rx, self.tx):
            if port:
                try:
                    port.close_port()
                except Exception:
                    pass
        self.rx = self.tx = self._port = None

    def _connect(self):
        self.rx = rtmidi.MidiIn()
        self.tx = rtmidi.MidiOut()
        self.rx.ignore_types(sysex=False, timing=True, active_sense=True)
        for port in (self.rx, self.tx):
            matches = [(i, s) for i, s in enumerate(port.get_ports())
                       if "ME25" in s.upper().replace("-", "").replace(" ", "")]
            if len(matches) != 1:
                raise DeviceError("Подключи один ME-25 и проверь MIDI-драйвер BOSS")
            index, self._port = matches[0]
            port.open_port(index)
        self.ping()

    def _transact(self, message, expect_reply, timeout=1.2, retries=2):
        with self._lock:
            try:
                if self.tx is None:
                    self._connect()
                for _ in range(retries if expect_reply else 1):
                    for _ in range(256):
                        if not self.rx.get_message():
                            break
                    self.tx.send_message(list(message))
                    if not expect_reply:
                        time.sleep(.05)
                        return
                    end = time.monotonic() + timeout
                    while time.monotonic() < end:
                        packet = self.rx.get_message()
                        if packet and packet[0] and packet[0][0] == 240:
                            return bytes(packet[0])
                        time.sleep(.002)
                raise DeviceError("ME-25 не ответил")
            except Exception as exc:
                self._close_locked()
                raise DeviceError(str(exc)) from exc

    def status(self, force=False, ttl=2):
        with self._lock:
            try:
                result = dict(self.ping(), connected=True, last_error=None)
            except DeviceError as exc:
                self._close_locked()
                result = dict(connected=False, last_error=str(exc), identity="", port="")
            return dict(result, card=None, detail="Windows MIDI", last_seen=self.last_seen)
