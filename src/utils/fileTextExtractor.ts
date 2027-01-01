import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/** Keeps Vercel request payloads small while preserving enough context for a full quiz. */
export const MAX_EXTRACTED_CHARS = 25_000;
const MAX_FILE_BYTES = 25 * 1024 * 1024;

export interface ExtractedFileText {
  text: string;
  fileName: string;
  pageCount?: number;
  truncated?: boolean;
  warning?: string;
}

export class FileExtractionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FileExtractionError';
  }
}

function getFileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function extractPdfText(file: File): Promise<{ text: string; pageCount: number }> {
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data });

  try {
    const pdf = await loadingTask.promise;
    const pageCount = pdf.numPages;
    const pages: string[] = [];

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      let pageText = '';
      for (const item of content.items) {
        if (!('str' in item) || typeof item.str !== 'string') continue;
        pageText += item.str;
        if (item.hasEOL) {
          pageText += '\n';
        } else if (item.str && !/\s$/.test(item.str)) {
          pageText += ' ';
        }
      }
      const cleaned = pageText.trim();
      if (cleaned) pages.push(cleaned);
    }

    await loadingTask.destroy();
    return { text: pages.join('\n\n'), pageCount };
  } catch (error) {
    try {
      await loadingTask.destroy();
    } catch {
      // ignore cleanup errors
    }
    const name = error && typeof error === 'object' ? (error as { name?: string }).name : '';
    if (name === 'PasswordException') {
      throw new FileExtractionError(
        'This PDF is password-protected. Remove the password, or copy and paste the text instead.'
      );
    }
    throw new FileExtractionError(
      'Could not read this PDF. It may be corrupted or unsupported. Please paste the text instead.'
    );
  }
}

/**
 * Extracts plain text from a PDF, DOCX, TXT, or Markdown file in the browser so
 * only compact text (never raw binary files) is sent to the serverless API.
 */
export async function extractTextFromFile(file: File): Promise<ExtractedFileText> {
  const fileName = file.name?.trim() || 'Uploaded file';
  const extension = getFileExtension(fileName);

  if (file.size > MAX_FILE_BYTES) {
    throw new FileExtractionError(
      `"${fileName}" is larger than 25 MB. Please upload a smaller file or paste the text instead.`
    );
  }

  let rawText = '';
  let pageCount: number | undefined;

  if (extension === 'txt' || extension === 'md' || extension === 'markdown') {
    rawText = await file.text();
  } else if (extension === 'docx') {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      rawText = result.value;
    } catch {
      throw new FileExtractionError(
        'Could not read this Word document. Make sure it is a valid .docx file, or paste the text instead.'
      );
    }
  } else if (extension === 'pdf') {
    const result = await extractPdfText(file);
    rawText = result.text;
    pageCount = result.pageCount;
    if (!cleanExtractedText(rawText)) {
      throw new FileExtractionError(
        'This PDF appears to be scanned or has no selectable text. Please copy and paste the text instead.'
      );
    }
  } else {
    throw new FileExtractionError(
      'Unsupported file type. Please upload a PDF, DOCX, TXT, or MD file, or paste the text instead.'
    );
  }

  const cleaned = cleanExtractedText(rawText);
  if (!cleaned) {
    throw new FileExtractionError(
      extension === 'pdf'
        ? 'This PDF appears to be scanned or has no selectable text. Please copy and paste the text instead.'
        : `No readable text was found in "${fileName}". Please check the file or paste the text instead.`
    );
  }

  const truncated = cleaned.length > MAX_EXTRACTED_CHARS;
  const text = truncated ? cleaned.slice(0, MAX_EXTRACTED_CHARS).trimEnd() : cleaned;
  const warning = truncated
    ? `This document is long, so only the first ${MAX_EXTRACTED_CHARS.toLocaleString()} characters were extracted. For best results, split it into smaller parts.`
    : undefined;

  return {
    text,
    fileName,
    ...(pageCount !== undefined ? { pageCount } : {}),
    truncated,
    ...(warning ? { warning } : {}),
  };
}
