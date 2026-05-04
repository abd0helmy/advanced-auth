import e, { Router } from 'express';
import { User } from '../models/user.model';
import { protect, restrictTo } from '../middlewares/auth.middlware';
import { catchAsync } from '../utils/asyncHandler';

const router = Router();

/**
 * @swagger
 * /api/admin/users:
 *   get:
 *     tags:
 *       - Admin
 *     summary: List all users
 *     description: Retrieve list of all users (admin-only). Requires admin role and valid JWT token.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Users list retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                         description: User ID (MongoDB ObjectId)
 *                       name:
 *                         type: string
 *                       email:
 *                         type: string
 *                         format: email
 *                       role:
 *                         type: string
 *                         enum:
 *                           - user
 *                           - admin
 *                       isEmailVerified:
 *                         type: boolean
 *               required:
 *                 - status
 *                 - data
 *       401:
 *         description: Not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Insufficient permissions (not admin)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get(
  '/users',
  protect,
  restrictTo('admin'),
  catchAsync(async (req: any, res: any) => {
    const users = await User.find(
      {},
      {
        name: 1,
        email: 1,
        role: 1,
        isEmailVerified: 1,
      },
    );
    res.status(200).json({
      status: 'success',
      data: users,
    });
  }),
);

export default router;
