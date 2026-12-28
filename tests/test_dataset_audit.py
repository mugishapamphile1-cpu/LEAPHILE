import tempfile
import unittest
from pathlib import Path
from scripts.audit_row_sweep_dataset import audit

class DatasetAuditTests(unittest.TestCase):
    def test_valid_and_duplicate(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for split in ("train", "val"):
                (root / "images" / split).mkdir(parents=True)
                (root / "labels" / split).mkdir(parents=True)
                (root / "images" / split / "a.jpg").write_bytes(split.encode())
                (root / "labels" / split / "a.txt").write_text("0 0.5 0.5 0.2 0.2\n")
            self.assertTrue(audit(root, ["plant"])["ok"])
            (root / "images" / "val" / "a.jpg").write_bytes(b"train")
            self.assertFalse(audit(root, ["plant"])["ok"])

    def test_bad_box_and_missing_label(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "images" / "train").mkdir(parents=True)
            (root / "images" / "train" / "a.jpg").write_bytes(b"image")
            self.assertFalse(audit(root, ["plant"])["ok"])
            (root / "labels" / "train").mkdir(parents=True)
            (root / "labels" / "train" / "a.txt").write_text("9 0.5 0.5 0.2 0.2")
            self.assertFalse(audit(root, ["plant"])["ok"])

if __name__ == "__main__":
    unittest.main()
