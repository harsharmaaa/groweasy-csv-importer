# Use the official Node.js 22 LTS image (alpine for smaller footprint)
FROM node:22-alpine

# Create app directory
WORKDIR /usr/src/app

# Install app dependencies
# A wildcard is used to ensure both package.json AND package-lock.json are copied
COPY package*.json ./

# Install dependencies (only production dependencies for a leaner image)
RUN npm install --production

# Bundle app source code
COPY . .

# Bind the app to port 5000
EXPOSE 5000

# Set environment variables for production
ENV NODE_ENV=production
ENV PORT=5000

# Start the application
CMD [ "node", "src/index.js" ]
