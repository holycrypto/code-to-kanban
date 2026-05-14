#!/bin/bash
# GitLab Kanban 一键启动脚本

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# 加载 .env 配置
if [ ! -f .env ]; then
  echo "未找到 .env 文件，正在从 .env.sample 创建..."
  cp .env.sample .env
  echo "请编辑 .env 文件填入你的 GitLab 配置后重新运行此脚本"
  exit 1
fi

set -a
source .env
set +a

# 默认端口
BACKEND_PORT=${BACKEND_PORT:-8000}
FRONTEND_PORT=${FRONTEND_PORT:-3000}

# 清理函数：退出时杀掉子进程
cleanup() {
  echo ""
  echo "正在停止服务..."
  [ -n "$BACKEND_PID" ] && kill "$BACKEND_PID" 2>/dev/null
  [ -n "$FRONTEND_PID" ] && kill "$FRONTEND_PID" 2>/dev/null
  wait 2>/dev/null
  echo "已停止"
  exit 0
}
trap cleanup SIGINT SIGTERM

# 检查 Python 依赖
echo "检查 Python 依赖..."
pip3 install -q -r requirements.txt 2>/dev/null || pip install -q -r requirements.txt 2>/dev/null

# 检查前端依赖
if [ ! -d "web/node_modules" ]; then
  echo "安装前端依赖..."
  cd web && npm install && cd ..
fi

# 启动后端
echo "启动后端 (port: $BACKEND_PORT)..."
cd "$SCRIPT_DIR"
python3 -m uvicorn server:app --host 0.0.0.0 --port "$BACKEND_PORT" &
BACKEND_PID=$!

# 启动前端
echo "启动前端 (port: $FRONTEND_PORT)..."
cd "$SCRIPT_DIR/web"
VITE_BACKEND_PORT=$BACKEND_PORT npx vite --port "$FRONTEND_PORT" &
FRONTEND_PID=$!

echo ""
echo "========================================="
echo "  GitLab Kanban 已启动"
echo "  前端: http://localhost:$FRONTEND_PORT"
echo "  后端: http://localhost:$BACKEND_PORT"
echo "  按 Ctrl+C 停止所有服务"
echo "========================================="
echo ""

# 等待子进程
wait
