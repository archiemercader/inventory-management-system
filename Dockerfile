FROM node:18-alpine

# Set working directory
WORKDIR /usr/src/app
#WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy application source
COPY . .

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S shop-user -u 1001

# Change ownership of the app directory
RUN chown -R shop-user:nodejs /usr/src/app
USER shop-user

EXPOSE 3000

CMD ["node", "src/server.js"]
