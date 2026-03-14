import { removeBackground } from "@imgly/background-removal-node";
import formidable, { File as FormidableFile } from "formidable";
import fs from "fs";
import { NextApiRequest, NextApiResponse } from "next";
import path from "path";

export const config = {
  api: {
    bodyParser: false,
  },
};

type Config = {
  debug: boolean; // enable or disable useful console.log outputs
  model: 'small' | 'medium'; // The model to use. (Default "medium")
  output: {
    format: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/x-rgba8'; // The output format. (Default "image/png")
    quality: number; // The quality. (Default: 0.8)
    type: 'foreground' | 'background' | 'mask'; // The output type. (Default "foreground")
  };
};



// FIX 1: Wrap form.parse in a Promise so Next.js can track the async work.
// The old callback-based approach caused "API resolved without sending a
// response" because Next.js considered the handler done as soon as the
// synchronous function returned, before the callback ever ran.
function parseForm(req: NextApiRequest): Promise<{ files: formidable.Files }> {
  return new Promise((resolve, reject) => {
    const form = formidable({});
    form.parse(req, (err, _fields, files) => {
      if (err) reject(err);
      else resolve({ files });
    });
  });
}

function getMimeType(filepath: string): string {
  const ext = path.extname(filepath).toLowerCase();
  const map: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".bmp": "image/bmp",
  };
  return map[ext] ?? "image/jpeg";
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  let config: Config = {
    debug: true,
    model: "medium",
    output: {
      format: "image/png",
      quality: 1,
      type: "mask",
    },
  };

  try {
    const { files } = await parseForm(req);

    const file = (Array.isArray(files.image) ? files.image[0] : files.image) as FormidableFile | undefined;

    if (!file) {
      return res.status(400).json({ error: "No image file provided" });
    }

    const filepath = file.filepath;
    const buffer = fs.readFileSync(filepath);

    // FIX 2: removeBackground requires a Blob with a MIME type set.
    // Passing a raw Buffer gives "Unsupported format" because the library
    // inspects the Blob's type property to determine the image format.
    const mimeType = getMimeType(filepath);
    const blob = new Blob([buffer], { type: mimeType });

    const resultBlob = await removeBackground(blob, config);

    const arrayBuffer = await resultBlob.arrayBuffer();
    const output = Buffer.from(arrayBuffer);

    res.setHeader("Content-Type", "image/png");
    res.send(output);
  } catch (error) {
    console.error("Background removal error:", error);
    res.status(500).json({ error: "Background removal failed" });
  }
}