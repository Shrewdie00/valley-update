const ValleyAutomationGuard = Java.loadClass("net.valley.companion.land.AutomationGuard");

global.valleyCanAutomate = (level, machine, target) => ValleyAutomationGuard.mayAccess(level, machine, target);
global.valleyCanAutomateArea = (level, machine, radius) => ValleyAutomationGuard.mayAccessArea(level, machine, radius);
