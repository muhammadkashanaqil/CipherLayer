"""Exceptions raised by the pipeline and API. Each carries the HTTP status and code the API returns."""


class CipherLayerError(Exception):
    """Base class for all expected errors."""
    status_code = 400
    code = "error"


class InvalidInputError(CipherLayerError):
    """The caller gave bad input (short password, bad sequence, bad key...)."""
    status_code = 422
    code = "invalid_input"


class InvalidFileFormatError(CipherLayerError):
    """The uploaded file is not a valid .clyr container (bad magic/version/truncated header)."""
    status_code = 400
    code = "invalid_file"


class DecryptionError(CipherLayerError):
    """Wrong password, or the file was modified/corrupted. Deliberately does not say which."""
    status_code = 401
    code = "decryption_failed"


class PayloadTooLargeError(CipherLayerError):
    status_code = 413
    code = "file_too_large"


class ServerBusyError(CipherLayerError):
    status_code = 503
    code = "server_busy"


class DatabaseUnavailableError(CipherLayerError):
    status_code = 503
    code = "database_unavailable"