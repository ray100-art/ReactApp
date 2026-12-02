// Photos for the sample products, looked up by product id.
// With a real backend each product will carry its own photo URL instead.

// A bundled photo (require(...)) or a photo from the internet ({ uri })
export type Photo = number | { uri: string };

export const productPhotos: Record<string, Photo> = {
  p1: require('@/assets/images/products/p1.jpg'),
  p2: require('@/assets/images/products/p2.jpg'),
  p3: require('@/assets/images/products/p3.jpg'),
  p4: require('@/assets/images/products/p4.jpg'),
  e1: require('@/assets/images/products/e1.jpg'),
  e2: require('@/assets/images/products/e2.jpg'),
  e3: require('@/assets/images/products/e3.jpg'),
  e4: require('@/assets/images/products/e4.jpg'),
  w1: require('@/assets/images/products/w1.jpg'),
  w2: require('@/assets/images/products/w2.jpg'),
  w3: require('@/assets/images/products/w3.jpg'),
  m1: require('@/assets/images/products/m1.jpg'),
  m2: require('@/assets/images/products/m2.jpg'),
  m3: require('@/assets/images/products/m3.jpg'),
  s1: require('@/assets/images/products/s1.jpg'),
  s2: require('@/assets/images/products/s2.jpg'),
  s3: require('@/assets/images/products/s3.jpg'),
  s4: require('@/assets/images/products/s4.jpg'),
  h1: require('@/assets/images/products/h1.jpg'),
  h2: require('@/assets/images/products/h2.jpg'),
  h3: require('@/assets/images/products/h3.jpg'),
  h4: require('@/assets/images/products/h4.jpg'),
  k1: require('@/assets/images/products/k1.jpg'),
  k2: require('@/assets/images/products/k2.jpg'),
  k3: require('@/assets/images/products/k3.jpg'),
  k4: require('@/assets/images/products/k4.jpg'),
  b1: require('@/assets/images/products/b1.jpg'),
  b2: require('@/assets/images/products/b2.jpg'),
  b3: require('@/assets/images/products/b3.jpg'),
  t1: require('@/assets/images/products/t1.jpg'),
  t2: require('@/assets/images/products/t2.jpg'),
  sp1: require('@/assets/images/products/sp1.jpg'),
  sp2: require('@/assets/images/products/sp2.jpg'),
  sp3: require('@/assets/images/products/sp3.jpg'),
};
