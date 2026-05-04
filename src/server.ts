import { connectToDB } from './config/db';
import dotenv from 'dotenv';
dotenv.config();

import http from 'node:http';
import app from './app';

async function startServer() {
  await connectToDB();

  const server = http.createServer(app);

  server.listen(process.env.PORT, () => {
    console.log(`Server is now listening on port ${process.env.PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Error starting server:', error);
  process.exit(1);
});
