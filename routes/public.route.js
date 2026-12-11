import express from "express";

const router = express.Router();

router.get("/info", (req, res) => {
    res.json({
        message: "This is public information. No token required.",
        service: "Task API",
        timestamp: new Date().toISOString()
    });
});

export default router;
