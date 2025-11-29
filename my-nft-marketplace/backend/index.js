import express from 'express';
import multer from 'multer';
import cors from 'cors';
import dotenv from 'dotenv';
import { Readable } from 'stream';
import PinataSDK from '@pinata/sdk';

dotenv.config();

const { PINATA_API_KEY, PINATA_API_SECRET, PORT = 4000 } = process.env;

// Kiểm tra API Key trước khi khởi động
if (!PINATA_API_KEY || !PINATA_API_SECRET) {
  console.error('Missing Pinata API credentials in .env');
  process.exit(1);
}

const pinata = new PinataSDK(PINATA_API_KEY, PINATA_API_SECRET);

const app = express();
app.use(cors({
  origin: 'http://localhost:5173', // Thay bằng cổng React của bạn
  optionsSuccessStatus: 200,
}));
app.use(express.json());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // Giới hạn 10MB
});

app.post('/pinFile', upload.single('file'), async (req, res) => {
  try {
    const stream = Readable.from(req.file.buffer);
    const result = await pinata.pinFileToIPFS(stream, { pinataMetadata: { name: req.file.originalname } });
    res.json({ success: true, hash: result.IpfsHash });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, error: e.message || e });
  }
});

app.post('/pinJSON', async (req, res) => {
  try {
    const result = await pinata.pinJSONToIPFS(req.body);
    res.json({ success: true, hash: result.IpfsHash });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, error: e.message || e });
  }
});

app.listen(PORT, () => console.log(`Pinata proxy running on port ${PORT}`));