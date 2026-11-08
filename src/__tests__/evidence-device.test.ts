import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { expoEvidenceDevice, JPEG_QUALITY } from '@/services/evidence-device';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(),
}));

jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: jest.fn() },
  SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
}));

jest.mock('expo-file-system', () => ({
  File: jest.fn(),
}));

const picker = jest.mocked(ImagePicker);
const documents = jest.mocked(DocumentPicker);
const manipulate = jest.mocked(ImageManipulator.manipulate);
const FileMock = jest.mocked(File);

const imageAsset = { uri: 'file:///cache/picked.jpg', width: 4032, height: 3024 };

beforeEach(() => {
  jest.clearAllMocks();
});

describe('expoEvidenceDevice.pickImage', () => {
  it('opens the photo library for images only, without compressing or reading metadata', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [imageAsset] } as never);

    await expect(expoEvidenceDevice.pickImage('library')).resolves.toEqual({
      status: 'picked',
      value: { uri: imageAsset.uri, width: 4032, height: 3024 },
    });
    expect(picker.launchImageLibraryAsync).toHaveBeenCalledWith({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1,
      exif: false,
    });
    expect(picker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
  });

  it('asks for the camera before taking a photo', async () => {
    picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: true } as never);
    picker.launchCameraAsync.mockResolvedValue({ canceled: false, assets: [imageAsset] } as never);

    await expect(expoEvidenceDevice.pickImage('camera')).resolves.toMatchObject({ status: 'picked' });
    expect(picker.launchCameraAsync).toHaveBeenCalled();
  });

  it('reports a denied camera without opening it', async () => {
    picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: false } as never);

    await expect(expoEvidenceDevice.pickImage('camera')).resolves.toEqual({ status: 'denied' });
    expect(picker.launchCameraAsync).not.toHaveBeenCalled();
  });

  it('reports a canceled pick', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: null } as never);

    await expect(expoEvidenceDevice.pickImage('library')).resolves.toEqual({ status: 'canceled' });
  });
});

describe('expoEvidenceDevice.pickPdf', () => {
  it('opens the document picker for one PDF, copied where the app can read it', async () => {
    documents.getDocumentAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///cache/report.pdf', name: 'report.pdf', size: 5000, mimeType: 'application/pdf' }],
    } as never);

    await expect(expoEvidenceDevice.pickPdf()).resolves.toEqual({
      status: 'picked',
      value: { uri: 'file:///cache/report.pdf', name: 'report.pdf', sizeBytes: 5000, mimeType: 'application/pdf' },
    });
    expect(documents.getDocumentAsync).toHaveBeenCalledWith({
      type: 'application/pdf',
      copyToCacheDirectory: true,
      multiple: false,
    });
  });
});

describe('expoEvidenceDevice.saveJpeg', () => {
  function mockManipulator() {
    const rendered = {
      saveAsync: jest.fn().mockResolvedValue({ uri: 'file:///cache/saved.jpg', width: 1000, height: 750 }),
      release: jest.fn(),
    };
    const context = {
      resize: jest.fn(),
      renderAsync: jest.fn().mockResolvedValue(rendered),
      release: jest.fn(),
    };
    manipulate.mockReturnValue(context as never);
    return { context, rendered };
  }

  it('resizes and saves a JPEG at the evidence quality, then releases the image', async () => {
    const { context, rendered } = mockManipulator();

    await expect(
      expoEvidenceDevice.saveJpeg(imageAsset, { width: 1000, height: 750 })
    ).resolves.toEqual({ uri: 'file:///cache/saved.jpg', width: 1000, height: 750 });
    expect(manipulate).toHaveBeenCalledWith(imageAsset.uri);
    expect(context.resize).toHaveBeenCalledWith({ width: 1000, height: 750 });
    expect(rendered.saveAsync).toHaveBeenCalledWith({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
    expect(rendered.release).toHaveBeenCalled();
    expect(context.release).toHaveBeenCalled();
  });

  it('re-encodes without resizing when no size is given', async () => {
    const { context } = mockManipulator();

    await expoEvidenceDevice.saveJpeg(imageAsset, null);

    expect(context.resize).not.toHaveBeenCalled();
  });
});

describe('expoEvidenceDevice files', () => {
  it('reads a file\'s bytes from the device', async () => {
    const bytes = new ArrayBuffer(8);
    FileMock.mockImplementation(() => ({ arrayBuffer: jest.fn().mockResolvedValue(bytes) }) as never);

    await expect(expoEvidenceDevice.readFile('file:///cache/photo.jpg')).resolves.toBe(bytes);
    expect(FileMock).toHaveBeenCalledWith('file:///cache/photo.jpg');
  });

  it('deletes a temporary copy that exists', async () => {
    const remove = jest.fn();
    FileMock.mockImplementation(() => ({ exists: true, delete: remove }) as never);

    await expoEvidenceDevice.deleteFile('file:///cache/photo.jpg');

    expect(remove).toHaveBeenCalled();
  });

  it('leaves alone anything that is not a file on the device', async () => {
    await expoEvidenceDevice.deleteFile('content://media/external/images/1');

    expect(FileMock).not.toHaveBeenCalled();
  });

  it('never throws while deleting', async () => {
    FileMock.mockImplementation(() => {
      throw new Error('No such file');
    });

    await expect(expoEvidenceDevice.deleteFile('file:///cache/gone.jpg')).resolves.toBeUndefined();
  });
});
