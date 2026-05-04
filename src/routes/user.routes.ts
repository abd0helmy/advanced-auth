import { Router } from 'express';
import { protect } from '../middlewares/auth.middlware';

const router = Router();

/**
 * @swagger
 * /api/user/profile:
 *   get:
 *     tags:
 *       - User
 *     summary: Get user profile
 *     description: Retrieve authenticated user profile information. Requires valid JWT token.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: This is a protected route
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *               required:
 *                 - message
 *                 - user
 *       401:
 *         description: Not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
// Example protected route to get user profile
router.get('/profile', protect, (req, res) => {
  res.json({
    user: req.user,
  });
});

export default router;
