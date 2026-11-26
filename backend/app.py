import logging

from flask import Flask, jsonify, send_from_directory

from .config import ROOT_DIR
from .routes import api
from .storage import StorageError


def create_app() -> Flask:
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024
    logging.basicConfig(level=logging.INFO)
    app.register_blueprint(api)

    @app.get("/")
    def index():
        frontend = ROOT_DIR.parent / "frontend" / "dist"
        if (frontend / "index.html").exists():
            return send_from_directory(frontend, "index.html")
        return jsonify({"message": "Food Waste Diary API is running. Start the Vite frontend on port 5173."})

    @app.get("/assets/<path:filename>")
    def assets(filename):
        frontend = ROOT_DIR.parent / "frontend" / "dist"
        return send_from_directory(frontend / "assets", filename)

    @app.errorhandler(StorageError)
    def storage_error(error):
        return jsonify({"message": str(error)}), 500

    @app.errorhandler(413)
    def file_too_large(_error):
        return jsonify({"message": "CSV uploads must be 5 MB or smaller."}), 413

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)

