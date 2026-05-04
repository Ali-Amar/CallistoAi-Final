/**
 * Web Terminal API Routes
 * 
 * Provides REST endpoints for CLI web terminal functionality.
 */

import { Router, type Request, type Response } from 'express';
import { getWebTerminalService } from '../services/web-terminal.service.js';

const router = Router();
const terminalService = getWebTerminalService();

/**
 * Create a new terminal session
 * POST /api/terminal/sessions
 */
router.post('/sessions', async (req: Request, res: Response) => {
  try {
    const { workingDirectory, environment } = req.body;
    
    const session = await terminalService.createSession({
      workingDirectory
    });

    if (environment && typeof environment === 'object') {
      terminalService.setSessionEnvironment(session.id, environment as Record<string, string>);
    }

    res.status(201).json({
      success: true,
      session: {
        id: session.id,
        createdAt: session.createdAt,
        workingDirectory: session.workingDirectory,
        isActive: session.isActive
      }
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

router.post('/connect', async (req: Request, res: Response): Promise<void> => {
  try {
    const { provider, credentials = {}, sessionId, workingDirectory } = req.body;

    if (!provider) {
      res.status(400).json({ success: false, error: 'Provider is required' });
      return;
    }

    let activeSessionId = sessionId as string | undefined;
    if (!activeSessionId) {
      const created = await terminalService.createSession({ workingDirectory });
      activeSessionId = created.id;
    }

    const result = await terminalService.connectProvider(
      activeSessionId,
      provider,
      credentials as Record<string, string>
    );

    res.json({
      success: true,
      sessionId: activeSessionId,
      provider,
      result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * List all active sessions
 * GET /api/terminal/sessions
 */
router.get('/sessions', async (_req: Request, res: Response) => {
  try {
    const sessions = terminalService.listSessions();

    res.json({
      success: true,
      sessions: sessions.map(s => ({
        id: s.id,
        createdAt: s.createdAt,
        lastActivity: s.lastActivity,
        workingDirectory: s.workingDirectory,
        isActive: s.isActive,
        commandCount: s.history.length
      }))
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get a specific session
 * GET /api/terminal/sessions/:sessionId
 */
router.get('/sessions/:sessionId', async (req: Request, res: Response): Promise<void> => {
  try {
    const sessionId = req.params.sessionId as string;
    const session = terminalService.getSession(sessionId);

    if (!session) {
      res.status(404).json({
        success: false,
        error: 'Session not found'
      });
      return;
    }

    res.json({
      success: true,
      session: {
        id: session.id,
        createdAt: session.createdAt,
        lastActivity: session.lastActivity,
        workingDirectory: session.workingDirectory,
        isActive: session.isActive,
        history: session.history.map(h => ({
          id: h.id,
          command: h.command,
          args: h.args,
          exitCode: h.exitCode,
          startTime: h.startTime,
          duration: h.duration
        }))
      }
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Terminate a session
 * DELETE /api/terminal/sessions/:sessionId
 */
router.delete('/sessions/:sessionId', async (req: Request, res: Response): Promise<void> => {
  try {
    const sessionId = req.params.sessionId as string;
    
    await terminalService.terminateSession(sessionId);

    res.json({
      success: true,
      message: 'Session terminated'
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Execute a command in a session
 * POST /api/terminal/sessions/:sessionId/execute
 */
router.post('/sessions/:sessionId/execute', async (req: Request, res: Response): Promise<void> => {
  try {
    const sessionId = req.params.sessionId as string;
    const { command, args = [] } = req.body;

    if (!command) {
      res.status(400).json({
        success: false,
        error: 'Command is required'
      });
      return;
    }

    const result = await terminalService.executeCommand(sessionId, command, args);

    res.json({
      success: true,
      result: {
        commandId: result.commandId,
        output: result.output,
        exitCode: result.exitCode,
        duration: result.duration
      }
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Execute a Callisto CLI command
 * POST /api/terminal/execute
 */
router.post('/execute', async (req: Request, res: Response): Promise<void> => {
  try {
    const { command, args = [], sessionId } = req.body;

    if (!command) {
      res.status(400).json({
        success: false,
        error: 'Command is required'
      });
      return;
    }

    // Get or create session
    let activeSessionId: string;
    if (sessionId) {
      activeSessionId = sessionId as string;
    } else {
      const sessions = terminalService.listSessions();
      if (sessions.length > 0) {
        activeSessionId = sessions[0]!.id;
      } else {
        const newSession = await terminalService.createSession();
        activeSessionId = newSession.id;
      }
    }

    const result = await terminalService.executeCallistoCommand(
      activeSessionId,
      command,
      args
    );

    res.json({
      success: true,
      sessionId: activeSessionId,
      result: {
        commandId: result.commandId,
        output: result.output,
        exitCode: result.exitCode,
        duration: result.duration
      }
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get command output
 * GET /api/terminal/sessions/:sessionId/commands/:commandId
 */
router.get('/sessions/:sessionId/commands/:commandId', async (req: Request, res: Response): Promise<void> => {
  try {
    const sessionId = req.params.sessionId as string;
    const commandId = req.params.commandId as string;
    
    const output = terminalService.getCommandOutput(sessionId, commandId);

    if (output === undefined) {
      res.status(404).json({
        success: false,
        error: 'Command not found'
      });
      return;
    }

    res.json({
      success: true,
      output
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get command history
 * GET /api/terminal/sessions/:sessionId/history
 */
router.get('/sessions/:sessionId/history', async (req: Request, res: Response): Promise<void> => {
  try {
    const sessionId = req.params.sessionId as string;
    
    const history = terminalService.getCommandHistory(sessionId);

    res.json({
      success: true,
      history: history.map(h => ({
        id: h.id,
        command: h.command,
        args: h.args,
        exitCode: h.exitCode,
        startTime: h.startTime,
        endTime: h.endTime,
        duration: h.duration
      }))
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get available CLI commands
 * GET /api/terminal/commands
 */
router.get('/commands', async (_req: Request, res: Response) => {
  try {
    const commands = terminalService.getAvailableCommands();

    res.json({
      success: true,
      commands
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get help for a command
 * GET /api/terminal/commands/:command/help
 */
router.get('/commands/:command/help', async (req: Request, res: Response): Promise<void> => {
  try {
    const command = req.params.command as string;
    
    const help = await terminalService.getCommandHelp(command);

    res.json({
      success: true,
      command,
      help
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * SSE endpoint for streaming command output
 * GET /api/terminal/sessions/:sessionId/stream
 */
router.get('/sessions/:sessionId/stream', async (req: Request, res: Response) => {
  const sessionId = req.params.sessionId as string;

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const session = terminalService.getSession(sessionId);
  if (!session) {
    res.write(`data: ${JSON.stringify({ error: 'Session not found' })}\n\n`);
    res.end();
    return;
  }

  // Send initial connection event
  res.write(`data: ${JSON.stringify({ type: 'connected', sessionId })}\n\n`);

  // Listen for command output
  const outputHandler = (data: { sessionId: string; commandId: string; chunk: string }) => {
    if (data.sessionId === sessionId) {
      res.write(`data: ${JSON.stringify({ type: 'output', ...data })}\n\n`);
    }
  };

  const errorHandler = (data: { sessionId: string; commandId: string; chunk: string }) => {
    if (data.sessionId === sessionId) {
      res.write(`data: ${JSON.stringify({ type: 'error', ...data })}\n\n`);
    }
  };

  const completeHandler = (data: { sessionId: string; commandId: string; exitCode: number }) => {
    if (data.sessionId === sessionId) {
      res.write(`data: ${JSON.stringify({ type: 'complete', ...data })}\n\n`);
    }
  };

  terminalService.on('command:output', outputHandler);
  terminalService.on('command:error', errorHandler);
  terminalService.on('command:complete', completeHandler);

  // Clean up on disconnect
  req.on('close', () => {
    terminalService.off('command:output', outputHandler);
    terminalService.off('command:error', errorHandler);
    terminalService.off('command:complete', completeHandler);
  });
});

export default router;
