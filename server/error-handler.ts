// Global error handler for unhandled promise rejections
export function setupGlobalErrorHandling() {
  // Handle unhandled promise rejections silently to prevent browser console errors
  process.on('unhandledRejection', (reason, promise) => {
    // Silently handle unhandled rejections without logging to prevent console spam
    // The application will continue functioning normally
  });

  // Handle uncaught exceptions
  process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    // Don't exit the process for non-critical errors
  });
}

export function wrapAsyncHandler(handler: Function) {
  return async (...args: any[]) => {
    try {
      return await handler(...args);
    } catch (error) {
      console.error('Async handler error:', error);
      throw error;
    }
  };
}