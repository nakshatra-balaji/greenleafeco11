import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

// The device's side of evidence files: picking a photo or PDF, re-encoding
// photos, reading a file's bytes, and deleting the copies made along the way.
// The evidence file service decides what to do with them; keeping the native
// modules here lets the service be tested without them.

export type PhotoSource = 'library' | 'camera';

export interface DeviceImage {
  uri: string;
  width: number;
  height: number;
}

export interface DeviceDocument {
  uri: string;
  name: string;
  sizeBytes: number | null;
  mimeType: string | null;
}

export type DevicePick<T> =
  | { status: 'picked'; value: T }
  | { status: 'canceled' }
  | { status: 'denied' };

export interface EvidenceDevice {
  pickImage(source: PhotoSource): Promise<DevicePick<DeviceImage>>;
  pickPdf(): Promise<DevicePick<DeviceDocument>>;
  // Saves a JPEG copy, resized to the given size if there is one. Re-encoding
  // also leaves out the photo's metadata, such as its location.
  saveJpeg(image: DeviceImage, size: { width: number; height: number } | null): Promise<DeviceImage>;
  readFile(uri: string): Promise<ArrayBuffer>;
  // Deletes a temporary copy, if it's a file on the device. Never throws.
  deleteFile(uri: string): Promise<void>;
}

// JPEG quality for evidence photos: clear at 1000 × 1000, and small.
export const JPEG_QUALITY = 0.8;

const imageOptions: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: false,
  // The photo is re-encoded afterwards, so the picker shouldn't compress it too.
  quality: 1,
  exif: false,
};

async function pickImage(source: PhotoSource): Promise<DevicePick<DeviceImage>> {
  let result: ImagePicker.ImagePickerResult;

  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      return { status: 'denied' };
    }

    result = await ImagePicker.launchCameraAsync(imageOptions);
  } else {
    // The system photo picker needs no permission.
    result = await ImagePicker.launchImageLibraryAsync(imageOptions);
  }

  const asset = result.canceled ? undefined : result.assets[0];

  if (!asset) {
    return { status: 'canceled' };
  }

  return { status: 'picked', value: { uri: asset.uri, width: asset.width, height: asset.height } };
}

async function pickPdf(): Promise<DevicePick<DeviceDocument>> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/pdf',
    copyToCacheDirectory: true,
    multiple: false,
  });
  const asset = result.canceled ? undefined : result.assets[0];

  if (!asset) {
    return { status: 'canceled' };
  }

  return {
    status: 'picked',
    value: {
      uri: asset.uri,
      name: asset.name,
      sizeBytes: typeof asset.size === 'number' ? asset.size : null,
      mimeType: asset.mimeType ?? null,
    },
  };
}

async function saveJpeg(
  image: DeviceImage,
  size: { width: number; height: number } | null
): Promise<DeviceImage> {
  const context = ImageManipulator.manipulate(image.uri);

  try {
    if (size) {
      context.resize(size);
    }

    const rendered = await context.renderAsync();

    try {
      const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
      return { uri: saved.uri, width: saved.width, height: saved.height };
    } finally {
      rendered.release();
    }
  } finally {
    context.release();
  }
}

async function readFile(uri: string): Promise<ArrayBuffer> {
  // On the web, picked files are blob: or data: addresses.
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    return response.arrayBuffer();
  }

  return new File(uri).arrayBuffer();
}

async function deleteFile(uri: string): Promise<void> {
  if (Platform.OS === 'web' || !uri.startsWith('file:')) {
    return;
  }

  try {
    const file = new File(uri);

    if (file.exists) {
      file.delete();
    }
  } catch {
    // A copy left in the cache is cleared by the system eventually.
  }
}

export const expoEvidenceDevice: EvidenceDevice = {
  pickImage,
  pickPdf,
  saveJpeg,
  readFile,
  deleteFile,
};
