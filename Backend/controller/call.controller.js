export const getIceServers = (req, res) => {
  const iceServers = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];

  // Optional TURN server configured via server-side environment variables
  if (process.env.TURN_URL) {
    const turnEntry = { urls: process.env.TURN_URL };
    if (process.env.TURN_USERNAME) {
      turnEntry.username = process.env.TURN_USERNAME;
    }
    if (process.env.TURN_CREDENTIAL) {
      turnEntry.credential = process.env.TURN_CREDENTIAL;
    }
    iceServers.push(turnEntry);
  }

  res.status(200).json({ iceServers });
};
