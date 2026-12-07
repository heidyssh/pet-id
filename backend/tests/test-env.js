// Las pruebas de integración deben ser deterministas y no contactar servicios
// externos aunque el desarrollador use Cloudinary o un proveedor visual en su
// archivo .env local.
process.env.NODE_ENV = 'test';
process.env.IMAGE_STORAGE_PROVIDER = 'local';
process.env.VISION_PROVIDER = 'disabled';

