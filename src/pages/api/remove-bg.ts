import formidable, { File as FormidableFile } from "formidable";
import { NextApiRequest, NextApiResponse } from "next";
import * as ort from "onnxruntime-node";
import sharp from "sharp";
import fs from "fs";
import path from "path";

// Vercel serverless functions are read-only except for /tmp.
// We download the model here on cold start and reuse it across warm requests.
const MODEL_URL =
  "https://huggingface.co/onnx-community/BiRefNet-ONNX/blob/main/onnx/model_fp16.onnx";
const MODEL_PATH = path.join("/tmp", "model_fp16.onnx");

let session: ort.InferenceSession | null = null;

export const config = {
  api: {
    bodyParser: false,
    responseLimit: false,
  },
};

async function downloadModel(): Promise<void> {
  // Already on disk from a previous warm request — skip download
  if (fs.existsSync(MODEL_PATH)) {
    console.log("[remove-bg] model already in /tmp, skipping download");
    return;
  }

  console.log("[remove-bg] downloading model from Hugging Face...");
  const res = await fetch(MODEL_URL);

  if (!res.ok) {
    throw new Error(`Failed to download model: ${res.status} ${res.statusText}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  fs.writeFileSync(MODEL_PATH, Buffer.from(arrayBuffer));
  console.log("[remove-bg] model downloaded and saved to /tmp");
}

async function getSession(): Promise<ort.InferenceSession> {
  if (session) return session;

  // Ensure model is on disk before loading
  await downloadModel();

  session = await ort.InferenceSession.create(MODEL_PATH, {
    executionProviders: ["cpu"],
  });

  return session;
}

function parseForm(req: NextApiRequest): Promise<{ files: formidable.Files }> {
  return new Promise((resolve, reject) => {
    const form = formidable({});
    form.parse(req, (err, _fields, files) => {
      if (err) reject(err);
      else resolve({ files });
    });
  });
}

function logStep(start: number, step: string) {
  const elapsed = ((Date.now() - start) / 1000).toFixed(2);
  console.log(`[remove-bg] ${step} - ${elapsed}s`);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { files } = await parseForm(req);

    const file = (
      Array.isArray(files.image) ? files.image[0] : files.image
    ) as FormidableFile | undefined;

    if (!file) {
      return res.status(400).json({ error: "No image file provided" });
    }

    const buffer = fs.readFileSync(file.filepath);
    const start = Date.now();
    console.log("[remove-bg] starting");

    // Cold start: downloads model (~100 MB) on first ever request.
    // Warm requests reuse the cached session — no download, no reload.
    const session = await getSession();
    logStep(start, "model ready");

    const size = 1024;

    const { data } = await sharp(buffer)
      .resize(size, size)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    logStep(start, "image resized + preprocessed");

    const floatData = new Float32Array(3 * size * size);
    for (let i = 0; i < size * size; i++) {
      floatData[i] = data[i * 3] / 255; // R
      floatData[i + size * size] = data[i * 3 + 1] / 255; // G
      floatData[i + 2 * size * size] = data[i * 3 + 2] / 255; // B
    }

    logStep(start, "tensor prepared");

    const tensor = new ort.Tensor("float32", floatData, [1, 3, size, size]);
    console.log("[remove-bg] running inference...");

    const inferStart = Date.now();
    const result = await session.run({ input_image: tensor });
    console.log(
      `[remove-bg] inference done in ${((Date.now() - inferStart) / 1000).toFixed(2)}s`
    );

    const mask = result.output_image.data as Float32Array;

    const alpha = Buffer.alloc(size * size);
    for (let i = 0; i < size * size; i++) {
      alpha[i] = Math.min(255, Math.max(0, Math.round(mask[i] * 255)));
    }

    logStep(start, "mask converted");

    const rgbaData = Buffer.alloc(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      rgbaData[i * 4 + 0] = data[i * 3 + 0]; // R
      rgbaData[i * 4 + 1] = data[i * 3 + 1]; // G
      rgbaData[i * 4 + 2] = data[i * 3 + 2]; // B
      rgbaData[i * 4 + 3] = alpha[i];         // A
    }

    const rgba = await sharp(rgbaData, {
      raw: { width: size, height: size, channels: 4 },
    })
      .png()
      .toBuffer();

    logStep(start, "final image generated");

    res.setHeader("Content-Type", "image/png");
    res.send(rgba);

    console.log(
      `[remove-bg] finished in ${((Date.now() - start) / 1000).toFixed(2)}s`
    );
  } catch (error) {
    console.error("Background removal error:", error);
    res.status(500).json({ error: "Background removal failed" });
  }
}