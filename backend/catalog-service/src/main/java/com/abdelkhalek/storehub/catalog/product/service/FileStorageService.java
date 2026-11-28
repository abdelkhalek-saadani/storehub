package com.abdelkhalek.storehub.catalog.product.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Service
public class FileStorageService {


    private final Path root;

    public FileStorageService(@Value("${storehub.upload-dir}") String dir) {
        this.root = Paths.get(dir).toAbsolutePath().normalize();
    }

    public Resource load(String name) {
        Path file = root.resolve(name).normalize();
        if (!file.startsWith(root) || !Files.exists(file)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return new FileSystemResource(file);
    }

    public String save(MultipartFile file) {
        String type = file.getContentType();
        if (type == null || !type.startsWith("image/")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only images allowed");
        }
        try {
            Files.createDirectories(root);
            String ext = StringUtils.getFilenameExtension(file.getOriginalFilename());
            String name = UUID.randomUUID() + (ext != null ? "." + ext : "");
            Files.copy(file.getInputStream(), root.resolve(name));
            return name;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public void delete(String name) {
        try {
            Files.deleteIfExists(root.resolve(name).normalize());
        } catch (IOException ignored) { }
    }
}