import QRCode from 'qrcode';

const otpAuthUrl = process.argv[2]; // Get the OTP Auth URL from command line arguments

if (!otpAuthUrl) {
  console.error('Please provide the OTP Auth URL as a command line argument.');
  process.exit(1);
}

async function generateQRCode() {
  await QRCode.toFile('otp-qr.png', otpAuthUrl);
  console.log('QR code generated and saved as otp-qr.png');
}

generateQRCode().catch((err) => {
  console.error('Error generating QR code:', err);
  process.exit(1);
});
