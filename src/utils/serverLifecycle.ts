// =====================================
// Server Lifecycle State
// =====================================

let isReady = false;

let isShuttingDown = false;

// =====================================
// Mark Server Ready
// =====================================

const markReady = (): void => {
  if (!isShuttingDown) {
    isReady = true;
  }
};

// =====================================
// Begin Server Shutdown
// =====================================

const beginShutdown = (): boolean => {
  if (isShuttingDown) {
    return false;
  }

  isShuttingDown = true;

  isReady = false;

  return true;
};

// =====================================
// Get Server Lifecycle State
// =====================================

const getState = () => ({
  isReady,

  isShuttingDown,
});

// =====================================
// Server Lifecycle Utility
// =====================================

export const ServerLifecycle = {
  markReady,

  beginShutdown,

  getState,
};