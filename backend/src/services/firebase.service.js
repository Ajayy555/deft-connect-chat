const admin = require('firebase-admin');

// Ensure you have FIREBASE_SERVICE_ACCOUNT_KEY in your .env
// It should be a base64 encoded string of the firebase service account json OR path to the file
let isFirebaseInitialized = false;

try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    let serviceAccount;
    // Check if it's a JSON string, a path, or base64
    if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY.startsWith('{')) {
      serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
    } else {
      // Assuming base64 for simplicity in env vars
      serviceAccount = JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_KEY, 'base64').toString('ascii'));
    }
    
    const credentialCreator = admin.cert || (admin.credential && admin.credential.cert);
    if (!credentialCreator) {
      throw new Error('Firebase credential creator (cert) not found');
    }

    admin.initializeApp({
      credential: credentialCreator(serviceAccount)
    });
    isFirebaseInitialized = true;
    console.log('[Firebase] Firebase Admin initialized successfully.');
  } else {
    console.warn('[Firebase] FIREBASE_SERVICE_ACCOUNT_KEY not found in .env, push notifications will be disabled.');
  }
} catch (error) {
  console.error('[Firebase] Failed to initialize Firebase Admin:', error);
}

const sendPushNotification = async (fcmToken, title, body, data = {}) => {
  if (!isFirebaseInitialized || !fcmToken) return false;

  const message = {
    notification: {
      title,
      body,
    },
    data,
    token: fcmToken,
  };

  try {
    const response = await admin.messaging().send(message);
    console.log('[Firebase] Successfully sent message:', response);
    return true;
  } catch (error) {
    console.error('[Firebase] Error sending message:', error);
    return false;
  }
};

module.exports = {
  sendPushNotification
};
