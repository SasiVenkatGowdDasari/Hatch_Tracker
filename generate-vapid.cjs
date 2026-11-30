const {createECDH}=require('node:crypto');
const key=createECDH('prime256v1');key.generateKeys();
console.log('HATCH_VAPID_PUBLIC='+key.getPublicKey().toString('base64url'));
console.log('HATCH_VAPID_PRIVATE='+key.getPrivateKey().toString('base64url'));
