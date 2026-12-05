// Choosing a product photo and putting it in the shop's photo storage.
//
// 1. pickProductPhoto: the phone's photo library, or a file picker on the web.
// 2. uploadProductPhoto: shrinks the photo so its longest side is at most
//    1,200 pixels (sharp on any screen, quick to load on mobile data), saves
//    it as a JPEG and uploads it to the "product-images" bucket under
//    uploads/, with a new random name. The database only lets admins upload,
//    only new files, and only there (supabase/17_product_editor.sql).
//
// Uploading doesn't change any product yet: the photo is only used once the
// product is saved. A photo that's never saved just sits unused in storage.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';

const LONGEST_SIDE = 1200;

export type PickedPhoto = { uri: string; width: number; height: number };

// Returns null when the admin closes the picker without choosing
export async function pickProductPhoto(): Promise<PickedPhoto | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, width: asset.width, height: asset.height };
}

// A file name nobody has used: time + random letters, e.g. uploads/m4k2x9-8fj3k2la.jpg
function newPhotoPath() {
  const random = Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  return `uploads/${Date.now().toString(36)}-${random}.jpg`;
}

// Shrinks the photo (longest side at most LONGEST_SIDE, never enlarged) and
// turns it into JPEG bytes, ready to upload
export async function preparePhoto(photo: PickedPhoto): Promise<{ body: ArrayBuffer; width: number; height: number }> {
  let file: { uri: string; width: number; height: number };
  try {
    const context = ImageManipulator.manipulate(photo.uri);
    if (Math.max(photo.width, photo.height) > LONGEST_SIDE) {
      context.resize(photo.width >= photo.height ? { width: LONGEST_SIDE } : { height: LONGEST_SIDE });
    }
    const image = await context.renderAsync();
    file = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  } catch {
    throw new Error('That file couldn’t be opened as a photo. Choose a JPEG or PNG picture.');
  }

  try {
    const body = await (await fetch(file.uri)).arrayBuffer();
    return { body, width: file.width, height: file.height };
  } catch {
    throw new Error('The photo couldn’t be read. Try choosing it again.');
  }
}

// Returns the photo's path, to save with the product
export async function uploadProductPhoto(photo: PickedPhoto): Promise<string> {
  const { body } = await preparePhoto(photo);
  const path = newPhotoPath();
  const { error } = await supabase.storage.from('product-images').upload(path, body, {
    contentType: 'image/jpeg',
    upsert: false,
    cacheControl: '31536000', // a file's content never changes: browsers may keep it a year
  });
  if (error) {
    if (/fetch|network/i.test(error.message)) throw new Error("Couldn't upload the photo. Check your internet connection and try again.");
    if (/row-level security|unauthorized|403/i.test(error.message)) {
      throw new Error('Photo uploads aren’t switched on yet. Run supabase/17_product_editor.sql in Supabase.');
    }
    throw new Error(`Couldn't upload the photo: ${error.message}`);
  }
  return path;
}
